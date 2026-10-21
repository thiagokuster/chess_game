import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { RoomManager } from './roomManager.js';
import {
  getOpponentColor,
  getPlayerColorBySocket,
  isBotPlayerId,
  resolveChatSenderName,
  sanitizeChatText,
  sanitizeIncomingPlayer,
  sanitizeRoomConfig,
  toPublicPlayer,
  playerControlsSocket,
  resolveActorColor,
  resolveResponderColor
} from './security.js';

const corsOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const app = express();
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || corsOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    }
  })
);
app.use(express.json({ limit: '100kb' }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: corsOrigins,
    methods: ['GET', 'POST']
  }
});

const roomManager = new RoomManager();

// Endpoint simples de verificação do status do servidor
app.get('/api/status', (req, res) => {
  res.json({
    status: 'online',
    activeRooms: roomManager.rooms.size,
    timestamp: Date.now()
  });
});

// Endpoint para listar salas abertas/públicas
app.get('/api/rooms', (req, res) => {
  const publicRooms = [];
  roomManager.rooms.forEach((room, code) => {
    // Retorna salas que estão em espera
    if (room.status === 'waiting') {
      const host = room.players.w || room.players.b;
      publicRooms.push({
        code,
        host: host ? host.name : 'Host',
        hostRating: host ? host.rating : 1200,
        timeControl: room.timeControlMinutes,
        createdAt: room.createdAt
      });
    }
  });
  res.json(publicRooms);
});

// Função auxiliar para enviar o estado formatado da sala aos clientes
function emitRoomState(room, ioInstance) {
  if (!room) return;
  const gameState = {
    code: room.code,
    status: room.status,
    fen: room.chess.fen(),
    pgn: room.chess.pgn(),
    history: room.chess.history({ verbose: true }),
    turn: room.chess.turn(),
    timeControl: room.timeControlMinutes,
    timers: room.timers,
    players: { w: toPublicPlayer(room.players.w), b: toPublicPlayer(room.players.b) },
    spectators: room.spectators.map(toPublicPlayer),
    score: room.score,
    drawOfferFrom: room.drawOfferFrom,
    takebackRequestFrom: room.takebackRequestFrom,
    disconnectedColor: room.disconnectedColor,
    rematchRequestFrom: room.rematchRequestFrom || null,
    result: room.result || null
  };

  ioInstance.to(room.code).emit('gameState', gameState);
}

function finishGame(room, reason, winner, message) {
  if (room.status === 'finished') return;
  room.status = 'finished';
  room.timers.lastTimestamp = null;
  room.drawOfferFrom = null;
  room.takebackRequestFrom = null;
  if (room.disconnectTimeout) {
    clearTimeout(room.disconnectTimeout);
    room.disconnectTimeout = null;
  }
  if (winner === 'w') room.score.w += 1;
  else if (winner === 'b') room.score.b += 1;
  else room.score.draws += 1;

  room.result = { reason, winner, message };
  io.to(room.code).emit('gameOver', room.result);
  emitRoomState(room, io);
}

function handleSocketLeftRoom(socket, room) {
  const specIndex = room.spectators.findIndex(
    (s) => s.socketId === socket.id || s.id === socket.id
  );
  if (specIndex >= 0) {
    room.spectators.splice(specIndex, 1);
    socket.leave(room.code);
    emitRoomState(room, io);
    return;
  }

  let disconnectedColor = null;
  if (room.players.w && playerControlsSocket(room.players.w, socket.id)) {
    room.players.w.connected = false;
    disconnectedColor = 'w';
  } else if (room.players.b && playerControlsSocket(room.players.b, socket.id)) {
    room.players.b.connected = false;
    disconnectedColor = 'b';
  }

  if (!disconnectedColor) return;

  socket.leave(room.code);

  if (room.status !== 'playing') {
    room.players[disconnectedColor] = null;
    if (!room.players.w && !room.players.b && room.spectators.length === 0) {
      roomManager.removeRoom(room.code);
      return;
    }
    emitRoomState(room, io);
    return;
  }

  if (room.disconnectTimeout) {
    // Já há uma contagem de abandono em andamento; quem saiu primeiro continua sendo o responsável.
    emitRoomState(room, io);
    return;
  }

  room.disconnectedColor = disconnectedColor;
  const oppColor = disconnectedColor === 'w' ? 'b' : 'w';

  io.to(room.code).emit('chatMessage', {
    id: 'sys_' + Date.now(),
    sender: 'Sistema',
    text: `Atenção: ${disconnectedColor === 'w' ? 'Brancas' : 'Pretas'} se desconectaram. Aguardando reconexão (60s)...`,
    system: true,
    timestamp: Date.now()
  });

  room.disconnectTimeout = setTimeout(() => {
    room.disconnectTimeout = null;
    if (room.status === 'playing' && room.disconnectedColor === disconnectedColor) {
      finishGame(room, 'abandonment', oppColor,
        `Oponente abandonou a partida por desconexão. ${oppColor === 'w' ? 'Brancas' : 'Pretas'} vencem!`);
    }
    const anyoneConnected = room.players.w?.connected || room.players.b?.connected || room.spectators.length > 0;
    if (!anyoneConnected) roomManager.removeRoom(room.code);
  }, 60000);

  emitRoomState(room, io);
}

function tickClock(room, now = Date.now()) {
  if (room.status !== 'playing' || !(room.timeControlMinutes > 0) || !room.timers.lastTimestamp) return false;
  const elapsed = (now - room.timers.lastTimestamp) / 1000;
  room.timers.lastTimestamp = now;
  const activeColor = room.chess.turn();
  room.timers[activeColor] = Math.max(0, room.timers[activeColor] - elapsed);
  if (room.timers[activeColor] <= 0) {
    const winnerColor = activeColor === 'w' ? 'b' : 'w';
    finishGame(room, 'timeout', winnerColor,
      `Tempo esgotado! ${winnerColor === 'w' ? 'Brancas' : 'Pretas'} vencem por tempo.`);
    return true;
  }
  return false;
}

// Loop de timer do servidor executado a cada 1 segundo
setInterval(() => {
  const now = Date.now();
  roomManager.rooms.forEach((room) => {
    if (room.status !== 'playing' || !(room.timeControlMinutes > 0) || !room.timers.lastTimestamp) return;
    if (tickClock(room, now)) return;
    io.to(room.code).emit('timersUpdate', room.timers);
  });
}, 1000);

io.on('connection', (socket) => {
  console.log(`[Socket.IO] Cliente conectado: ${socket.id}`);

  // Payloads vêm do cliente sem garantia de formato; uma exceção aqui derrubaria o processo inteiro.
  const on = (event, handler) => {
    socket.on(event, (payload, callback) => {
      const data = payload && typeof payload === 'object' ? payload : {};
      const ack = typeof callback === 'function' ? callback : () => {};
      try {
        handler(data, ack);
      } catch (err) {
        console.error(`[Socket.IO] Erro no evento ${event}:`, err);
        ack({ success: false, error: 'Erro interno do servidor.' });
      }
    });
  };

  // Criar sala
  on('createRoom', ({ player, config }, ack) => {
    try {
      const safe = sanitizeIncomingPlayer(player);
      const stableId = player?.id && typeof player.id === 'string' ? player.id.slice(0, 128) : socket.id;
      const room = roomManager.createRoom({ ...safe, id: stableId, socketId: socket.id }, sanitizeRoomConfig(config));
      socket.join(room.code);
      console.log(`[Sala] ${socket.id} criou a sala ${room.code}`);
      
      const role = room.players.w?.socketId === socket.id ? 'w' : 'b';
      const resumeToken = room.initialResumeToken;
      room.initialResumeToken = null;
      ack({ success: true, roomCode: room.code, role, resumeToken });
      emitRoomState(room, io);
    } catch (err) {
      console.error('Erro ao criar sala:', err);
      ack({ success: false, error: err.message });
    }
  });

  // Entrar na sala
  on('joinRoom', ({ roomCode, player, resumeToken }, ack) => {
    try {
      const safe = sanitizeIncomingPlayer(player);
      const stableId = player?.id && typeof player.id === 'string' ? player.id.slice(0, 128) : socket.id;
      const { room, role, reconnect, resumeToken: issuedResumeToken } = roomManager.joinRoom(
        roomCode,
        { ...safe, id: stableId, socketId: socket.id },
        resumeToken
      );
      socket.join(room.code);
      console.log(`[Sala] ${socket.id} entrou na sala ${room.code} como ${role}`);

      ack({ success: true, roomCode: room.code, role, reconnect, resumeToken: issuedResumeToken });

      // Emite notificação no chat da sala
      const joinMsg = {
        id: 'sys_' + Date.now(),
        sender: 'Sistema',
        text: `${safe.name || 'Um jogador'} ${reconnect ? 'reconectou-se à' : 'entrou na'} partida.`,
        system: true,
        timestamp: Date.now()
      };
      io.to(room.code).emit('chatMessage', joinMsg);

      if (room.status === 'playing' && !room.timers.lastTimestamp) {
        room.timers.lastTimestamp = Date.now();
      }

      emitRoomState(room, io);
    } catch (err) {
      ack({ success: false, error: err.message });
    }
  });

  // Fazer uma jogada (Move)
  on('makeMove', ({ roomCode, move }, callback) => {
    const room = roomManager.getRoom(roomCode);
    if (!room || room.status !== 'playing') {
      if (callback) callback({ success: false, error: 'O jogo não está em andamento.' });
      return;
    }

    // Identifica se quem está fazendo o movimento é o jogador do turno correto
    const turnColor = room.chess.turn();
    const activePlayer = room.players[turnColor];
    const moverColor = getPlayerColorBySocket(room, socket.id);
    if (!activePlayer || !moverColor) {
      if (callback) callback({ success: false, error: 'Você não é um jogador desta sala.' });
      return;
    }

    let allowed = playerControlsSocket(activePlayer, socket.id);
    if (!allowed && isBotPlayerId(activePlayer.id)) {
      const human = room.players[getOpponentColor(turnColor)];
      allowed = playerControlsSocket(human, socket.id);
    }
    if (!allowed) {
      if (callback) callback({ success: false, error: 'Não é sua vez de jogar.' });
      return;
    }

    if (tickClock(room)) {
      if (callback) callback({ success: false, error: 'Seu tempo esgotou.' });
      return;
    }

    try {
      // Valida o movimento no xadrez do servidor
      const moveResult = room.chess.move(move);
      if (!moveResult) {
        if (callback) callback({ success: false, error: 'Movimento ilegal.' });
        return;
      }

      // Se fez movimento com sucesso, atualiza o timestamp do timer
      room.timers.lastTimestamp = Date.now();
      room.takebackRequestFrom = null;
      room.drawOfferFrom = null;

      if (callback) callback({ success: true });

      // Verifica condições de fim de jogo
      if (room.chess.isGameOver()) {
        if (room.chess.isCheckmate()) {
          finishGame(room, 'checkmate', turnColor,
            `Xeque-mate! ${turnColor === 'w' ? 'Brancas' : 'Pretas'} vencem a partida!`);
        } else if (room.chess.isStalemate()) {
          finishGame(room, 'stalemate', null, 'Empate por Rei Afogado (Stalemate)!');
        } else if (room.chess.isThreefoldRepetition()) {
          finishGame(room, 'repetition', null, 'Empate por repetição tripla de posição!');
        } else if (room.chess.isInsufficientMaterial()) {
          finishGame(room, 'insufficient', null, 'Empate por material insuficiente para xeque-mate!');
        } else {
          finishGame(room, '50moves', null, 'Empate pela regra dos 50 movimentos sem captura ou avanço de peão!');
        }
        return;
      }

      emitRoomState(room, io);
    } catch (err) {
      if (callback) callback({ success: false, error: 'Erro ao processar jogada: ' + err.message });
    }
  });

  // Chat
  on('sendMessage', ({ roomCode, text }) => {
    const room = roomManager.getRoom(roomCode);
    if (!room || !socket.rooms.has(room.code)) return;

    const safeText = sanitizeChatText(text);
    if (!safeText) return;

    const chatMsg = {
      id: 'msg_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      sender: resolveChatSenderName(room, socket.id),
      text: safeText,
      system: false,
      timestamp: Date.now()
    };

    io.to(room.code).emit('chatMessage', chatMsg);
  });

  // Desfazer jogada (Takeback)
  on('requestTakeback', ({ roomCode, color }) => {
    const room = roomManager.getRoom(roomCode);
    if (!room || room.status !== 'playing') return;

    // Acha a cor de quem está pedindo
    const requesterColor = resolveActorColor(room, socket.id, color);
    if (!requesterColor) return;

    room.takebackRequestFrom = requesterColor;
    emitRoomState(room, io);

    io.to(room.code).emit('chatMessage', {
      id: 'sys_' + Date.now(),
      sender: 'Sistema',
      text: `${requesterColor === 'w' ? 'Brancas' : 'Pretas'} solicitaram para desfazer o último lance.`,
      system: true,
      timestamp: Date.now()
    });
  });

  on('respondTakeback', ({ roomCode, accepted }) => {
    const room = roomManager.getRoom(roomCode);
    if (!room || room.status !== 'playing' || !room.takebackRequestFrom) return;

    const requester = room.takebackRequestFrom;
    const responderColor = resolveResponderColor(room, socket.id, requester);
    if (!responderColor) return;
    room.takebackRequestFrom = null;

    if (accepted) {
      if (tickClock(room)) return;
      // Volta uma ou duas jogadas para retornar à vez do solicitante
      room.chess.undo();
      if (room.chess.turn() !== requester) {
        room.chess.undo();
      }
      io.to(room.code).emit('chatMessage', {
        id: 'sys_' + Date.now(),
        sender: 'Sistema',
        text: 'Pedido de voltar jogada foi aceito.',
        system: true,
        timestamp: Date.now()
      });
    } else {
      io.to(room.code).emit('chatMessage', {
        id: 'sys_' + Date.now(),
        sender: 'Sistema',
        text: 'Pedido de voltar jogada foi recusado.',
        system: true,
        timestamp: Date.now()
      });
    }

    emitRoomState(room, io);
  });

  // Oferecer Empate (Draw Offer)
  on('offerDraw', ({ roomCode, color }) => {
    const room = roomManager.getRoom(roomCode);
    if (!room || room.status !== 'playing') return;

    const offereeColor = resolveActorColor(room, socket.id, color);
    if (!offereeColor) return;

    room.drawOfferFrom = offereeColor;
    emitRoomState(room, io);

    io.to(room.code).emit('chatMessage', {
      id: 'sys_' + Date.now(),
      sender: 'Sistema',
      text: `${offereeColor === 'w' ? 'Brancas' : 'Pretas'} ofereceram empate.`,
      system: true,
      timestamp: Date.now()
    });
  });

  on('respondDraw', ({ roomCode, accepted }) => {
    const room = roomManager.getRoom(roomCode);
    if (!room || room.status !== 'playing' || !room.drawOfferFrom) return;

    const offerer = room.drawOfferFrom;
    const responderColor = resolveResponderColor(room, socket.id, offerer);
    if (!responderColor) return;
    room.drawOfferFrom = null;

    if (accepted) {
      finishGame(room, 'agreed', null, 'Partida encerrada em empate por comum acordo.');
      return;
    } else {
      io.to(room.code).emit('chatMessage', {
        id: 'sys_' + Date.now(),
        sender: 'Sistema',
        text: 'A oferta de empate foi recusada.',
        system: true,
        timestamp: Date.now()
      });
    }

    emitRoomState(room, io);
  });

  // Desistir (Resign)
  on('resignGame', ({ roomCode, color }) => {
    const room = roomManager.getRoom(roomCode);
    if (!room || room.status !== 'playing') return;

    const ressignerColor = resolveActorColor(room, socket.id, color);
    if (!ressignerColor) return;

    const winnerColor = ressignerColor === 'w' ? 'b' : 'w';
    finishGame(room, 'resignation', winnerColor,
      `${ressignerColor === 'w' ? 'Brancas' : 'Pretas'} desistiram da partida. ${winnerColor === 'w' ? 'Brancas' : 'Pretas'} vencem!`);
  });

  // Propor Revanche (Rematch)
  on('requestRematch', ({ roomCode, color }) => {
    const room = roomManager.getRoom(roomCode);
    if (!room || room.status !== 'finished') return;

    const requesterColor = resolveActorColor(room, socket.id, color);
    if (!requesterColor) return;

    const opponentSeat = room.players[requesterColor === 'w' ? 'b' : 'w'];
    const sameController = room.players.w && room.players.b && room.players.w.socketId === room.players.b.socketId;
    if (sameController || isBotPlayerId(opponentSeat?.id)) {
      room.rematchRequestFrom = null;
      roomManager.startGame(room);
      io.to(room.code).emit('chatMessage', {
        id: 'sys_' + Date.now(), sender: 'Sistema', text: 'Nova partida iniciada. Boa partida!', system: true, timestamp: Date.now()
      });
      emitRoomState(room, io);
      return;
    }

    if (!room.rematchRequestFrom) {
      room.rematchRequestFrom = requesterColor;
      io.to(room.code).emit('chatMessage', {
        id: 'sys_' + Date.now(),
        sender: 'Sistema',
        text: `${requesterColor === 'w' ? 'Brancas' : 'Pretas'} propuseram revanche. Aguardando o oponente.`,
        system: true,
        timestamp: Date.now()
      });
      emitRoomState(room, io);
      return;
    }

    if (room.rematchRequestFrom === requesterColor) return;

    room.rematchRequestFrom = null;
    const tempW = room.players.w;
    room.players.w = room.players.b;
    room.players.b = tempW;
    if (room.players.w) room.players.w.color = 'w';
    if (room.players.b) room.players.b.color = 'b';

    roomManager.startGame(room);

    io.to(room.code).emit('chatMessage', {
      id: 'sys_' + Date.now(),
      sender: 'Sistema',
      text: 'Revanche aceita! Cores invertidas. Boa partida!',
      system: true,
      timestamp: Date.now()
    });

    emitRoomState(room, io);
  });

  on('leaveRoom', ({ roomCode }) => {
    const room = roomManager.getRoom(roomCode);
    if (!room) return;
    handleSocketLeftRoom(socket, room);
  });

  socket.on('disconnect', () => {
    console.log(`[Socket.IO] Cliente desconectado: ${socket.id}`);
    roomManager.rooms.forEach((room) => handleSocketLeftRoom(socket, room));
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`[Servidor Royale Chess] Executando na porta ${PORT}`);
});
