import { Chess } from 'chess.js';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { sanitizeIncomingPlayer } from './security.js';

// Central de Armazenamento de Salas em Memória
// (Pode ser substituído por Redis em arquiteturas distribuídas)
export class RoomManager {
  constructor() {
    this.rooms = new Map();
  }

  // Gera um código aleatório de 6 caracteres maiúsculos (letras e números)
  generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Removido O, 0, 1, I para evitar ambiguidades
    let code;
    do {
      code = '';
      for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }
    } while (this.rooms.has(code));
    return code;
  }

  createRoom(hostPlayer, config = {}) {
    const roomCode = this.generateRoomCode();
    const timeControlMinutes = config.timeControl ?? 10;
    const initialSeconds = timeControlMinutes * 60;

    const room = {
      code: roomCode,
      createdAt: Date.now(),
      status: 'waiting', // waiting, playing, finished
      chess: new Chess(),
      timeControlMinutes,
      turn: 'w',
      timers: {
        w: initialSeconds,
        b: initialSeconds,
        lastTimestamp: null
      },
      timerInterval: null,
      players: {
        w: null,
        b: null
      },
      spectators: [],
      // Resume credentials stay server-side and are never included in gameState.
      resumeTokenHashes: { w: null, b: null },
      score: {
        w: 0,
        b: 0,
        draws: 0
      },
      drawOfferFrom: null,
      takebackRequestFrom: null,
      disconnectTimeout: null,
      disconnectedColor: null,
      rematchRequestFrom: null,
      result: null
    };

    // Determina a cor do criador (Host)
    let hostColor = config.preferredColor || 'w';
    if (hostColor === 'random') {
      hostColor = Math.random() < 0.5 ? 'w' : 'b';
    }

    const safeHost = sanitizeIncomingPlayer(hostPlayer);
    room.players[hostColor] = {
      id: hostPlayer.id,
      socketId: hostPlayer.socketId || null,
      name: safeHost.name,
      rating: safeHost.rating,
      avatar: safeHost.avatar,
      avatarImage: safeHost.avatarImage,
      connected: true,
      color: hostColor
    };

    room.initialResumeToken = this.issueResumeToken(room, hostColor);

    this.rooms.set(roomCode, room);
    return room;
  }

  getRoom(roomCode) {
    if (typeof roomCode !== 'string' || !roomCode) return null;
    return this.rooms.get(roomCode.toUpperCase());
  }

  joinRoom(roomCode, player, resumeToken) {
    const room = this.getRoom(roomCode);
    if (!room) {
      throw new Error('Sala não encontrada ou não existe.');
    }

    // Verifica se o jogador já está na sala (reconexão)
    if (room.players.w && room.players.w.id === player.id) {
      return this.reconnectPlayer(room, 'w', player, resumeToken);
    }
    if (room.players.b && room.players.b.id === player.id) {
      return this.reconnectPlayer(room, 'b', player, resumeToken);
    }

    // Acha a vaga de jogador disponível
    let assignedRole = null;
    if (!room.players.w) {
      assignedRole = 'w';
    } else if (!room.players.b) {
      assignedRole = 'b';
    }

    if (assignedRole) {
      const safe = sanitizeIncomingPlayer(player);
      room.players[assignedRole] = {
        id: player.id,
        socketId: player.socketId || null,
        name: safe.name,
        rating: safe.rating,
        avatar: safe.avatar || (assignedRole === 'w' ? 'king' : 'queen'),
        avatarImage: safe.avatarImage,
        connected: true,
        color: assignedRole
      };
      const issuedResumeToken = this.issueResumeToken(room, assignedRole);

      // Se ambos os jogadores estão preenchidos, a partida inicia
      if (room.players.w && room.players.b && room.status === 'waiting') {
        this.startGame(room);
      }

      return { room, role: assignedRole, reconnect: false, resumeToken: issuedResumeToken };
    } else {
      // Se a sala já tem 2 jogadores, entra como espectador
      const spec = sanitizeIncomingPlayer(player);
      room.spectators.push({
        id: player.id,
        socketId: player.socketId || null,
        name: spec.name,
        connected: true
      });
      return { room, role: 'spectator', reconnect: false };
    }
  }

  issueResumeToken(room, color) {
    const token = randomBytes(32).toString('hex');
    room.resumeTokenHashes[color] = createHash('sha256').update(token).digest('hex');
    return token;
  }

  reconnectPlayer(room, color, player, resumeToken) {
    const existing = room.players[color];
    const sameSocket = existing.socketId && existing.socketId === player.socketId;
    const expectedHash = room.resumeTokenHashes[color];
    const suppliedHash = typeof resumeToken === 'string' && /^[a-f0-9]{64}$/i.test(resumeToken)
      ? createHash('sha256').update(resumeToken).digest('hex')
      : null;
    const validToken = expectedHash && suppliedHash && timingSafeEqual(
      Buffer.from(expectedHash, 'hex'),
      Buffer.from(suppliedHash, 'hex')
    );

    if (!sameSocket && !validToken) {
      throw new Error('Credenciais de reconexão inválidas.');
    }

    existing.connected = true;
    if (player.socketId) existing.socketId = player.socketId;
    if (room.disconnectedColor === color) this.cancelDisconnectTimeout(room);
    const nextResumeToken = sameSocket ? undefined : this.issueResumeToken(room, color);
    return { room, role: color, reconnect: true, resumeToken: nextResumeToken };
  }

  startGame(room) {
    room.status = 'playing';
    room.chess.reset();
    room.turn = 'w';
    const initialSeconds = room.timeControlMinutes * 60;
    room.timers = {
      w: initialSeconds,
      b: initialSeconds,
      lastTimestamp: Date.now()
    };
    room.drawOfferFrom = null;
    room.takebackRequestFrom = null;
    room.result = null;
    room.rematchRequestFrom = null;
    this.cancelDisconnectTimeout(room);
  }

  cancelDisconnectTimeout(room) {
    if (room.disconnectTimeout) {
      clearTimeout(room.disconnectTimeout);
      room.disconnectTimeout = null;
    }
    room.disconnectedColor = null;
  }

  removeRoom(roomCode) {
    const room = this.getRoom(roomCode);
    if (room && room.timerInterval) {
      clearInterval(room.timerInterval);
    }
    this.rooms.delete(roomCode?.toUpperCase());
  }
}
