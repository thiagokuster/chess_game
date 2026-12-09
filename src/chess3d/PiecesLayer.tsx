import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { Chess, Square } from 'chess.js';
import { PieceMesh } from './PieceMesh';
import { FILES, squareToWorld, worldToSquare } from './coords';
import { BOARD_LIFT } from './officeDesk';
import { sound } from '../services/soundService';

const PIECE_Y = 1.03;
const SHADOW_R: Record<string, number> = { p: 0.3, n: 0.36, b: 0.36, r: 0.38, q: 0.42, k: 0.44 };

let contactShadowTex: THREE.Texture | null = null;
function getContactShadow() {
  if (contactShadowTex) return contactShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
    g.addColorStop(0, 'rgba(0,0,0,0.45)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  contactShadowTex = new THREE.CanvasTexture(canvas);
  contactShadowTex.magFilter = THREE.LinearFilter;
  contactShadowTex.minFilter = THREE.LinearMipmapLinearFilter;
  contactShadowTex.generateMipmaps = true;
  contactShadowTex.anisotropy = 8;
  return contactShadowTex;
}
const BOARD_Y = 0.98;
const ANIM_SPEED = 2.45;
const DRAG_THRESHOLD = 0.2;

interface PiecesLayerProps {
  chess: Chess;
  isFlipped: boolean;
  selectedSquare: Square | null;
  legalTargetSquares: Set<string>;
  lastMove?: { from: string; to: string };
  orbitMode: boolean;
  canControlTurn: boolean;
  onSelectSquare: (square: Square) => boolean;
  onTryMove: (from: Square, to: Square) => boolean;
  onClearSelection: () => void;
}

type PieceEntry = {
  uid: string;
  type: string;
  color: 'w' | 'b';
  square: Square;
};

type Anim = {
  key: string;
  uid: string;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  secondary?: { uid: string; from: THREE.Vector3; to: THREE.Vector3 };
  captureUid?: string;
};

type DragState = {
  uid: string;
  from: Square;
  origin: THREE.Vector3;
  lifted: boolean;
};

function boardPieces(chess: Chess): PieceEntry[] {
  const list: PieceEntry[] = [];
  chess.board().forEach((row, rankFromTop) => {
    row.forEach((piece, file) => {
      if (!piece) return;
      const rank = 8 - rankFromTop;
      const square = `${FILES[file]}${rank}` as Square;
      list.push({
        uid: `${piece.color}${piece.type}@${square}`,
        type: piece.type,
        color: piece.color,
        square
      });
    });
  });
  return list;
}

function worldAt(square: string, flipped: boolean) {
  const [x, , z] = squareToWorld(square, flipped);
  return new THREE.Vector3(x, PIECE_Y, z);
}

function trackPieces(
  prev: PieceEntry[],
  next: PieceEntry[],
  lastMove?: { from: string; to: string }
) {
  if (!lastMove) return { pieces: next };

  const prevBySq = new Map(prev.map((p) => [p.square, p]));
  const nextBySq = new Map(next.map((p) => [p.square, p]));
  const moverPrev = prevBySq.get(lastMove.from as Square);
  const moverNext = nextBySq.get(lastMove.to as Square);

  let captured: PieceEntry | undefined;
  const capturedOnTo = prevBySq.get(lastMove.to as Square);
  if (capturedOnTo && moverPrev && capturedOnTo.color !== moverPrev.color) {
    captured = capturedOnTo;
  } else if (moverPrev?.type === 'p' && lastMove.from[0] !== lastMove.to[0] && !capturedOnTo) {
    const epRank =
      moverPrev.color === 'w'
        ? String(Number(lastMove.to[1]) - 1)
        : String(Number(lastMove.to[1]) + 1);
    const ep = prevBySq.get(`${lastMove.to[0]}${epRank}` as Square);
    if (ep) captured = ep;
  }

  let rook: { prevUid: string; from: Square; to: Square } | undefined;
  if (moverPrev?.type === 'k' && Math.abs(lastMove.from.charCodeAt(0) - lastMove.to.charCodeAt(0)) === 2) {
    const rank = lastMove.from[1];
    const kingside = lastMove.to.charCodeAt(0) > lastMove.from.charCodeAt(0);
    const rookFrom = `${kingside ? 'h' : 'a'}${rank}` as Square;
    const rookTo = `${kingside ? 'f' : 'd'}${rank}` as Square;
    const rp = prevBySq.get(rookFrom);
    if (rp && nextBySq.get(rookTo)) {
      rook = { prevUid: rp.uid, from: rookFrom, to: rookTo };
    }
  }

  const raw = next.map((p) => {
    if (moverPrev && moverNext && p.square === lastMove.to) return { ...p, uid: moverPrev.uid };
    if (rook && p.square === rook.to) return { ...p, uid: rook.prevUid };
    return p;
  });
  const seen = new Set<string>();
  const claim = (p: PieceEntry): PieceEntry => {
    let uid = p.uid;
    if (seen.has(uid)) uid = `${p.color}${p.type}@${p.square}`;
    if (seen.has(uid)) uid = `${uid}#${p.square}`;
    seen.add(uid);
    return uid === p.uid ? p : { ...p, uid };
  };
  const moving = raw.filter((p) => p.square === lastMove.to || (rook && p.square === rook.to));
  const pieces = [...moving, ...raw.filter((p) => !moving.includes(p))].map(claim);

  return {
    pieces,
    moved:
      moverPrev && moverNext
        ? { uid: moverPrev.uid, from: lastMove.from as Square, to: lastMove.to as Square }
        : undefined,
    rook,
    captured
  };
}

function rayToBoardSquare(ray: THREE.Ray, flipped: boolean): Square | null {
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(BOARD_Y + BOARD_LIFT));
  const hit = new THREE.Vector3();
  if (!ray.intersectPlane(plane, hit)) return null;
  return worldToSquare(hit.x, hit.z, flipped);
}

export function PiecesLayer({
  chess,
  isFlipped,
  selectedSquare,
  legalTargetSquares,
  lastMove,
  orbitMode,
  canControlTurn,
  onSelectSquare,
  onTryMove,
  onClearSelection
}: PiecesLayerProps) {
  const fen = chess.fen();
  const moveKey = lastMove ? `${lastMove.from}-${lastMove.to}` : '';
  const live = useMemo(() => boardPieces(chess), [chess, fen]);
  const { gl } = useThree();

  const prevPieces = useRef<PieceEntry[]>(live);
  const [pieces, setPieces] = useState<PieceEntry[]>(live);
  const anim = useRef<Anim | null>(null);
  const lastAnimKey = useRef<string>('');
  const groupRefs = useRef<Map<string, THREE.Group>>(new Map());
  const drag = useRef<DragState | null>(null);
  const [dragging, setDragging] = useState(false);

  const placeIdle = (uid: string, square: Square) => {
    const pos = worldAt(square, isFlipped);
    const g = groupRefs.current.get(uid);
    if (
      g &&
      (!anim.current ||
        (anim.current.uid !== uid &&
          anim.current.secondary?.uid !== uid &&
          anim.current.captureUid !== uid)) &&
      (!drag.current || drag.current.uid !== uid)
    ) {
      g.position.copy(pos);
      g.scale.setScalar(1);
    }
  };

  useEffect(() => {
    const tracked = trackPieces(prevPieces.current, live, lastMove);
    const hadPrev = prevPieces.current.length > 0;

    if (tracked.moved && hadPrev && moveKey && lastAnimKey.current !== moveKey) {
      const secondary = tracked.rook
        ? {
            uid: tracked.rook.prevUid,
            from: worldAt(tracked.rook.from, isFlipped),
            to: worldAt(tracked.rook.to, isFlipped)
          }
        : undefined;

      anim.current = {
        key: moveKey,
        uid: tracked.moved.uid,
        from: worldAt(tracked.moved.from, isFlipped),
        to: worldAt(tracked.moved.to, isFlipped),
        t: 0,
        secondary,
        captureUid: tracked.captured?.uid
      };
      lastAnimKey.current = moveKey;
      const lastVerbose = chess.history({ verbose: true }).at(-1);
      if (tracked.rook) sound.castle();
      else if (lastVerbose?.promotion) sound.promote();
      else if (tracked.captured) sound.capture();
      else sound.move();
      if (chess.isCheck()) sound.check();
    }

    const keepCapture =
      tracked.captured && anim.current?.captureUid === tracked.captured.uid ? tracked.captured : undefined;
    const visible = keepCapture ? [...tracked.pieces, keepCapture] : tracked.pieces;
    visible.forEach((p) => placeIdle(p.uid, p.square));
    prevPieces.current = tracked.pieces;
    setPieces(visible);
  }, [live, lastMove, moveKey, isFlipped, fen]);

  useFrame((_, dt) => {
    const a = anim.current;
    if (!a) return;
    a.t = Math.min(1, a.t + dt * ANIM_SPEED);
    const ease = 1 - Math.pow(1 - a.t, 3);
    const main = groupRefs.current.get(a.uid);
    if (main) {
      main.position.lerpVectors(a.from, a.to, ease);
      main.position.y = PIECE_Y + Math.sin(ease * Math.PI) * 0.35;
    }
    if (a.secondary) {
      const rookG = groupRefs.current.get(a.secondary.uid);
      if (rookG) rookG.position.lerpVectors(a.secondary.from, a.secondary.to, ease);
    }
    if (a.captureUid) {
      const cap = groupRefs.current.get(a.captureUid);
      if (cap) {
        const u = Math.min(1, a.t * 1.35);
        const hop = Math.sin(Math.min(1, u * 1.2) * Math.PI);
        cap.position.y = PIECE_Y + hop * 0.34 - u * 0.08;
        cap.scale.setScalar(Math.max(0.04, 1 - u * u));
        cap.rotation.y = u * 0.85;
      }
    }
    if (a.t >= 1) {
      anim.current = null;
      const settled = boardPieces(chess);
      settled.forEach((p) => {
        const pos = worldAt(p.square, isFlipped);
        const grp = groupRefs.current.get(p.uid);
        if (grp) {
          grp.position.copy(pos);
          grp.scale.setScalar(1);
        }
      });
      setPieces(settled);
    }
  });

  const releaseCapture = (pointerId: number) => {
    try {
      gl.domElement.releasePointerCapture(pointerId);
    } catch {
      /* ignore */
    }
  };

  const endDrag = (e: ThreeEvent<PointerEvent>) => {
    const d = drag.current;
    if (!d) return;
    e.stopPropagation();
    releaseCapture(e.pointerId);

    const to = rayToBoardSquare(e.ray, isFlipped);
    const from = d.from;
    const grp = groupRefs.current.get(d.uid);
    const lifted = d.lifted;

    drag.current = null;
    setDragging(false);

    if (to && to !== from) {
      // Drop / release on another square → try move (e2→e4 included)
      if (legalTargetSquares.has(to) || chess.moves({ square: from, verbose: true }).some((m) => m.to === to)) {
        const ok = onTryMove(from, to);
        if (!ok && grp) grp.position.copy(d.origin);
        return;
      }
    }

    if (grp) grp.position.copy(d.origin);
    if (lifted) {
      // Canceled drag
      onClearSelection();
    }
    // Click without drag: selection already applied on pointer down
  };

  return (
    <group>
      {/* Drag follow plane — only while actively dragging */}
      {dragging && !orbitMode && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, BOARD_Y + 0.05, 0]}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            e.stopPropagation();
            const hit = new THREE.Vector3();
            const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(BOARD_Y + 0.05 + BOARD_LIFT));
            if (!e.ray.intersectPlane(plane, hit)) return;
            const grp = groupRefs.current.get(d.uid);
            if (grp) grp.position.set(hit.x, PIECE_Y + 0.4, hit.z);
          }}
          onPointerUp={endDrag}
        >
          <planeGeometry args={[12, 12]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      )}

      {pieces.map((p) => {
        const [x, , z] = squareToWorld(p.square, isFlipped);
        const selected = p.square === selectedSquare;
        const a = anim.current;
        const start =
          a?.uid === p.uid
            ? a.from
            : a?.secondary?.uid === p.uid
              ? a.secondary.from
              : new THREE.Vector3(x, PIECE_Y, z);

        return (
          <group
            key={p.uid}
            ref={(node) => {
              if (node) {
                groupRefs.current.set(p.uid, node);
                if (!node.userData.__placed) {
                  node.position.copy(start);
                  node.userData.__placed = true;
                }
              } else {
                groupRefs.current.delete(p.uid);
              }
            }}
            userData={{ square: p.square }}
            onPointerDown={(e: ThreeEvent<PointerEvent>) => {
              if (orbitMode || anim.current || !canControlTurn || dragging) return;
              e.stopPropagation();

              // Always allow selecting / switching to any own piece
              const ok = onSelectSquare(p.square);
              if (!ok) return;

              const origin = worldAt(p.square, isFlipped);
              drag.current = {
                uid: p.uid,
                from: p.square,
                origin: origin.clone(),
                lifted: false
              };

              try {
                gl.domElement.setPointerCapture(e.pointerId);
              } catch {
                /* ignore */
              }
            }}
            onPointerMove={(e: ThreeEvent<PointerEvent>) => {
              const d = drag.current;
              if (!d || d.uid !== p.uid) return;
              e.stopPropagation();
              const hit = new THREE.Vector3();
              const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(BOARD_Y + BOARD_LIFT));
              if (!e.ray.intersectPlane(plane, hit)) return;
              const dist = Math.hypot(hit.x - d.origin.x, hit.z - d.origin.z);
              if (!d.lifted && dist >= DRAG_THRESHOLD) {
                d.lifted = true;
                setDragging(true);
              }
              if (d.lifted) {
                const grp = groupRefs.current.get(d.uid);
                if (grp) grp.position.set(hit.x, PIECE_Y + 0.4, hit.z);
              }
            }}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          >
            {/* Low disk hitbox — pick/switch pieces; destinations use flat board squares */}
            <mesh position={[0, 0.08, 0]} visible={false} userData={{ __pick: true }}>
              <cylinderGeometry args={[0.45, 0.45, 0.16, 16]} />
              <meshBasicMaterial />
            </mesh>
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, 0.02, 0]}
              raycast={() => null}
            >
              <circleGeometry args={[SHADOW_R[p.type] ?? 0.36, 48]} />
              <meshBasicMaterial
                map={getContactShadow()}
                transparent
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
            <PieceMesh type={p.type} color={p.color} selected={selected} />
          </group>
        );
      })}
    </group>
  );
}
