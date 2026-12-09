/**
 * Headless Socket.IO gameplay QA against local server :3001
 * Covers: room create/join, moves, capture, promotion, chat, clock, resign, reconnect
 */
import { io } from 'socket.io-client';
import { Chess } from 'chess.js';

const URL = process.env.QA_SERVER_URL || 'http://127.0.0.1:3001';
const results = [];

function ok(name, pass, detail = '') {
  results.push({ name, pass: !!pass, detail });
  console.log(`[${pass ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`);
}

function client() {
  const socket = io(URL, { transports: ['websocket'], forceNew: true, reconnection: false });
  socket.__lastGameState = null;
  socket.on('gameState', (state) => {
    socket.__lastGameState = state;
  });
  return socket;
}

function once(socket, event, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout waiting for ${event}`)), timeoutMs);
    socket.once(event, (payload) => {
      clearTimeout(t);
      resolve(payload);
    });
  });
}

function emitAck(socket, event, payload, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout ack ${event}`)), timeoutMs);
    socket.emit(event, payload, (res) => {
      clearTimeout(t);
      resolve(res);
    });
  });
}

async function waitGameState(socket, pred, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (socket.__lastGameState && pred(socket.__lastGameState)) return socket.__lastGameState;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('waitGameState timeout');
}

async function main() {
  const statusRes = await fetch(`${URL}/api/status`);
  const statusJson = await statusRes.json();
  ok('api/status online', statusRes.ok && statusJson.status === 'online', JSON.stringify(statusJson));

  const host = client();
  const guest = client();
  await Promise.all([
    new Promise((r) => host.on('connect', r)),
    new Promise((r) => guest.on('connect', r)),
  ]);
  ok('socket connect host+guest', host.connected && guest.connected);

  const createRes = await emitAck(host, 'createRoom', {
    player: { id: 'qa_host', name: 'QA Host', rating: 1300, avatar: 'king' },
    config: { timeControl: 5, preferredColor: 'w' },
  });
  ok('createRoom', createRes?.success && createRes.roomCode, JSON.stringify(createRes));
  const roomCode = createRes.roomCode;
  const hostResume = createRes.resumeToken;

  const joinRes = await emitAck(guest, 'joinRoom', {
    roomCode,
    player: { id: 'qa_guest', name: 'QA Guest', rating: 1250, avatar: 'queen' },
  });
  ok('joinRoom', joinRes?.success, JSON.stringify(joinRes));

  let state = await waitGameState(host, (s) => s?.players?.b && s?.status === 'playing');
  ok('game starts with both players', state.status === 'playing', `status=${state.status}`);

  const clocksBefore = { w: state.timers?.w, b: state.timers?.b };
  ok('clock initialized (5 min)', clocksBefore.w === 300, `w=${clocksBefore.w}`);

  let moveRes = await emitAck(host, 'makeMove', { roomCode, move: { from: 'e2', to: 'e4' } });
  ok('move e2e4', moveRes?.success === true, JSON.stringify(moveRes));
  state = await waitGameState(guest, (s) => s.turn === 'b' && (s.history || []).length >= 1);
  ok('state sync after move', state.turn === 'b' && state.history.length >= 1, `turn=${state.turn} hist=${state.history.length}`);

  moveRes = await emitAck(guest, 'makeMove', { roomCode, move: { from: 'e7', to: 'e5' } });
  ok('move e7e5', moveRes?.success === true, JSON.stringify(moveRes));

  await emitAck(host, 'makeMove', { roomCode, move: { from: 'g1', to: 'f3' } });
  await emitAck(guest, 'makeMove', { roomCode, move: { from: 'b8', to: 'c6' } });
  await emitAck(host, 'makeMove', { roomCode, move: { from: 'f1', to: 'b5' } });
  await emitAck(guest, 'makeMove', { roomCode, move: { from: 'a7', to: 'a6' } });
  moveRes = await emitAck(host, 'makeMove', { roomCode, move: { from: 'b5', to: 'c6' } });
  state = await waitGameState(host, (s) => (s.history || []).some((m) => m.captured));
  ok('capture Bxc6', moveRes?.success === true && state.history.some((m) => m.captured === 'n'), `hist=${state.history.length}`);

  const chatPromise = once(guest, 'chatMessage', 5000);
  host.emit('sendMessage', { roomCode, text: 'qa-chat-ping' });
  const chat = await chatPromise;
  ok('chat message delivered', chat?.text === 'qa-chat-ping' && !chat.system, JSON.stringify(chat));

  await new Promise((r) => setTimeout(r, 1500));
  moveRes = await emitAck(guest, 'makeMove', { roomCode, move: { from: 'd7', to: 'd5' } });
  if (!moveRes?.success) {
    moveRes = await emitAck(guest, 'makeMove', { roomCode, move: { from: 'b7', to: 'c6' } });
  }
  ok('reply after capture', moveRes?.success === true, JSON.stringify(moveRes));
  state = await waitGameState(host, (s) => (s.history || []).length >= 8);
  ok(
    'clock ticks on play',
    state.timers && state.timers.b < clocksBefore.b,
    `b before=${clocksBefore.b} now=${state.timers?.b}`
  );

  const gameOverPromise = once(guest, 'gameOver', 6000);
  guest.emit('resignGame', { roomCode, color: 'b' });
  const endEvt = await gameOverPromise;
  state = await waitGameState(host, (s) => s.status === 'finished');
  ok('game end after resign', state.status === 'finished' && endEvt?.reason === 'resignation', JSON.stringify(endEvt));

  // history / PGN present
  ok('history + pgn present', Array.isArray(state.history) && typeof state.pgn === 'string' && state.pgn.length > 0, `pgnLen=${(state.pgn||'').length}`);

  // --- promotion game ---
  const h2 = client();
  const g2 = client();
  await Promise.all([new Promise((r) => h2.on('connect', r)), new Promise((r) => g2.on('connect', r))]);
  const c2 = await emitAck(h2, 'createRoom', {
    player: { id: 'ph', name: 'PromoH', rating: 1200, avatar: 'king' },
    config: { timeControl: 10, preferredColor: 'w' },
  });
  await emitAck(g2, 'joinRoom', {
    roomCode: c2.roomCode,
    player: { id: 'pg', name: 'PromoG', rating: 1200, avatar: 'queen' },
  });
  await waitGameState(h2, (s) => s.status === 'playing');

  const verified = [
    { from: 'a2', to: 'a4' },
    { from: 'b7', to: 'b5' },
    { from: 'a4', to: 'b5' },
    { from: 'a7', to: 'a5' },
    { from: 'b5', to: 'b6' },
    { from: 'a5', to: 'a4' },
    { from: 'b6', to: 'b7' },
    { from: 'a4', to: 'a3' },
    { from: 'b7', to: 'a8', promotion: 'q' },
  ];
  const chess = new Chess();
  for (const mv of verified) {
    if (!chess.move(mv)) throw new Error('offline promo line illegal: ' + JSON.stringify(mv));
  }

  let side = h2;
  let promoRes = null;
  for (const mv of verified) {
    promoRes = await emitAck(side, 'makeMove', { roomCode: c2.roomCode, move: mv });
    if (!promoRes?.success) {
      ok('promotion line move', false, `${mv.from}${mv.to}${mv.promotion || ''} ${JSON.stringify(promoRes)}`);
      break;
    }
    side = side === h2 ? g2 : h2;
  }
  ok('promotion move accepted', promoRes?.success === true && verified.at(-1)?.promotion === 'q', JSON.stringify(promoRes));
  if (promoRes?.success) {
    // a8=Q capturing black rook → board fen starts with Q
    const st = await waitGameState(h2, (s) => (s.fen || '').split(' ')[0].startsWith('Q'));
    ok('promotion fen has queen on a8', st.fen.split(' ')[0].startsWith('Q'), st.fen);
  }

  // --- reconnect during an active game ---
  const h3 = client();
  const g3 = client();
  await Promise.all([new Promise((r) => h3.on('connect', r)), new Promise((r) => g3.on('connect', r))]);
  const c3 = await emitAck(h3, 'createRoom', {
    player: { id: 'rh', name: 'ReHost', rating: 1200, avatar: 'king' },
    config: { timeControl: 3, preferredColor: 'w' },
  });
  const join3 = await emitAck(g3, 'joinRoom', {
    roomCode: c3.roomCode,
    player: { id: 'rg', name: 'ReGuest', rating: 1200, avatar: 'queen' },
  });
  ok('reconnect setup playing room', c3?.success && join3?.success, JSON.stringify({ c3, join3 }));
  await waitGameState(h3, (s) => s.status === 'playing');
  const token = c3.resumeToken;
  h3.disconnect();
  await new Promise((r) => setTimeout(r, 700));
  const h3b = client();
  await new Promise((r) => h3b.on('connect', r));
  const re = await emitAck(h3b, 'joinRoom', {
    roomCode: c3.roomCode,
    player: { id: 'rh', name: 'ReHost', rating: 1200, avatar: 'king' },
    resumeToken: token,
  });
  ok('reconnect via resumeToken', re?.success === true && re?.reconnect === true, JSON.stringify(re));
  const reState = await waitGameState(h3b, (s) => s.status === 'playing' && !!s.players?.w);
  ok('reconnected player receives gameState', reState.status === 'playing', `status=${reState.status}`);

  host.disconnect();
  guest.disconnect();
  h2.disconnect();
  g2.disconnect();
  g3.disconnect();
  h3b.disconnect();

  const failed = results.filter((r) => !r.pass);
  console.log('\n=== QA SUMMARY ===');
  console.log(`total=${results.length} pass=${results.length - failed.length} fail=${failed.length}`);
  if (failed.length) {
    for (const f of failed) console.log(` - ${f.name}: ${f.detail}`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
