/**
 * Simulates board interaction: select / switch / click-move / double pawn push.
 * Mirrors useBoardInteraction rules without R3F.
 */
import { Chess } from 'chess.js';

const results = [];
function ok(name, pass, detail = '') {
  results.push({ name, pass: !!pass, detail });
  console.log(`[${pass ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`);
}

function interactState(chess, playerColor = 'w') {
  let selected = null;
  const turn = () => chess.turn();
  const canControl = () => playerColor === turn();

  const legalTargets = () => {
    if (!selected) return new Set();
    return new Set(chess.moves({ square: selected, verbose: true }).map((m) => m.to));
  };

  const trySelect = (square) => {
    if (!canControl()) return false;
    const col = square.charCodeAt(0) - 97;
    const row = 8 - Number(square[1]);
    const piece = chess.board()[row]?.[col];
    if (piece && piece.color === turn()) {
      selected = square;
      return true;
    }
    return false;
  };

  const tryMove = (from, to) => {
    if (!canControl()) return false;
    const moves = chess.moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (!moves.length) return false;
    const mv = moves[0].promotion ? { from, to, promotion: 'q' } : { from, to };
    const res = chess.move(mv);
    selected = null;
    return !!res;
  };

  /** Click a square (board mesh path) — mirrors useBoardInteraction */
  const clickSquare = (square) => {
    if (!canControl()) return { type: 'blocked' };
    const col = square.charCodeAt(0) - 97;
    const row = 8 - Number(square[1]);
    const pieceThere = chess.board()[row]?.[col];
    if (pieceThere && pieceThere.color === turn()) {
      trySelect(square);
      return { type: 'select', square, targets: [...legalTargets()] };
    }
    const targets = legalTargets();
    if (selected && targets.has(square)) {
      const from = selected;
      const moved = tryMove(from, square);
      return { type: 'move', from, to: square, ok: moved, fen: chess.fen() };
    }
    selected = null;
    return { type: 'clear' };
  };

  return {
    get selected() {
      return selected;
    },
    legalTargets,
    clickSquare,
    trySelect,
    tryMove
  };
}

function main() {
  const chess = new Chess();
  let ui = interactState(chess, 'w');

  // --- Opening: double pawn push ---
  let r = ui.clickSquare('e2');
  ok('select e2', r.type === 'select' && r.targets.includes('e4') && r.targets.includes('e3'), JSON.stringify(r.targets));

  r = ui.clickSquare('d2');
  ok('switch e2 → d2', r.type === 'select' && ui.selected === 'd2', `selected=${ui.selected}`);
  ok('d2 has double push', r.targets.includes('d4'), JSON.stringify(r.targets));

  r = ui.clickSquare('e2');
  ok('switch d2 → e2 again', r.type === 'select' && ui.selected === 'e2', `selected=${ui.selected}`);

  r = ui.clickSquare('e4');
  ok('click-move e2→e4', r.type === 'move' && r.ok && r.to === 'e4', r.fen?.split(' ')[0]);
  ok('after e4 turn is black', chess.turn() === 'b', chess.turn());
  ok('selection cleared after move', ui.selected === null, String(ui.selected));

  // Black reply
  ui = interactState(chess, 'b');
  r = ui.clickSquare('e7');
  ok('black select e7', r.type === 'select' && r.targets.includes('e5'), JSON.stringify(r.targets));
  r = ui.clickSquare('e5');
  ok('black e7→e5', r.type === 'move' && r.ok, r.fen?.split(' ')[0]);

  // White knight development + switch to another piece (d2 still has a pawn)
  ui = interactState(chess, 'w');
  r = ui.clickSquare('g1');
  ok('select knight g1', r.type === 'select' && r.targets.includes('f3'), JSON.stringify(r.targets));
  // e2 is empty after e2e4 and is a LEGAL knight square — clicking it must MOVE, not "switch"
  ok('g1 lists empty e2 as move not piece-switch', r.targets.includes('e2'), 'expected e2 empty-legal');
  r = ui.clickSquare('d2');
  ok('switch knight → pawn d2', r.type === 'select' && ui.selected === 'd2', `selected=${ui.selected} type=${r.type}`);
  r = ui.clickSquare('g1');
  ok('switch back to knight', r.type === 'select' && ui.selected === 'g1', `selected=${ui.selected}`);
  r = ui.clickSquare('f3');
  ok('knight g1→f3', r.type === 'move' && r.ok, r.fen?.split(' ')[0]);

  // Black knight
  ui = interactState(chess, 'b');
  r = ui.clickSquare('b8');
  ok('select b8', r.type === 'select' && r.targets.includes('c6'));
  r = ui.clickSquare('c6');
  ok('b8→c6', r.type === 'move' && r.ok);

  // White bishop + capture sequence
  ui = interactState(chess, 'w');
  ui.clickSquare('f1');
  r = ui.clickSquare('b5');
  ok('Bf1→b5', r.type === 'move' && r.ok);

  ui = interactState(chess, 'b');
  ui.clickSquare('a7');
  r = ui.clickSquare('a6');
  ok('a7→a6', r.type === 'move' && r.ok);

  ui = interactState(chess, 'w');
  ui.clickSquare('b5');
  r = ui.clickSquare('c6');
  ok('capture Bxc6', r.type === 'move' && r.ok && chess.fen().includes('b'));

  // Illegal: white tries to act on black's turn
  ok('side to move is black after Bxc6', chess.turn() === 'b', chess.turn());
  ui = interactState(chess, 'w');
  r = ui.clickSquare('e5');
  ok('wrong side blocked', r.type === 'blocked', JSON.stringify(r));

  // Drag-drop on correct side (d7 is pinned by Bc6 — use h7)
  ui = interactState(chess, 'b');
  ui.trySelect('h7');
  const dragOk = ui.tryMove('h7', 'h6');
  ok('drag-drop h7→h6', dragOk, chess.fen().split(' ')[0]);

  // Multi-move mini game until move 10
  const game = new Chess();
  const script = [
    ['e2', 'e4'],
    ['e7', 'e5'],
    ['g1', 'f3'],
    ['b8', 'c6'],
    ['f1', 'c4'],
    ['g8', 'f6'],
    ['d2', 'd3'],
    ['d7', 'd6'],
    ['c1', 'g5'],
    ['h7', 'h6']
  ];
  let allOk = true;
  for (const [fromSq, toSq] of script) {
    const st = interactState(game, game.turn());
    const sel = st.clickSquare(fromSq);
    if (sel.type !== 'select') {
      allOk = false;
      ok(`script select ${fromSq}`, false, JSON.stringify(sel));
      break;
    }
    const mv = st.clickSquare(toSq);
    if (!(mv.type === 'move' && mv.ok)) {
      allOk = false;
      ok(`script ${fromSq}${toSq}`, false, JSON.stringify(mv));
      break;
    }
  }
  ok('10-ply click script', allOk, game.history().join(' '));

  // Double push after pawn has moved must fail
  const c2 = new Chess();
  c2.move('e2e4');
  c2.move('e7e5');
  const st2 = interactState(c2, 'w');
  st2.clickSquare('e4');
  const targets = st2.legalTargets();
  ok('advanced pawn no double step', !targets.has('e6') && targets.has('e5') === false, [...targets].join(','));
  // e4 pawn can go e5 only if empty - e5 occupied, so no forward
  ok('e4 pawn blocked by e5', targets.size === 0 || ![...targets].includes('e6'), [...targets].join(','));

  const failed = results.filter((x) => !x.pass);
  console.log('\n=== INTERACTION SIM ===');
  console.log(`total=${results.length} pass=${results.length - failed.length} fail=${failed.length}`);
  if (failed.length) {
    for (const f of failed) console.log(` - ${f.name}: ${f.detail}`);
    process.exitCode = 1;
  }
}

main();
