/**
 * RetroPC Chess by dark_igorek
 * https://sketchfab.com/3d-models/retropc-chess-31e657b251b546e69e6ae312fc0bf66a
 * CC-BY-4.0
 *
 * Extracts one mesh per type and side into public/models/chess/{w|b}/{k,q,r,b,n,p}.glb.
 * The source chessboard is discarded. Pieces are grounded, centered, and scaled
 * to 1 unit tall on a child so PieceMesh can setScalar the scene root.
 *
 * Source white sits on +X and black on −X. A −90° yaw maps that onto our board
 * (white faces −Z, black faces +Z).
 */
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const src =
  process.argv[2] ||
  path.join(process.env.USERPROFILE || '', 'Downloads', 'retropc_chess.glb');
const outDir = path.join(root, 'public/models/chess');

const KEEP = {
  w: {
    k: 'king_w_6',
    q: 'queen_w_31',
    r: 'rook_w_34',
    b: 'bishop_w_2',
    n: 'knight_w_9',
    p: 'pawn_w_22'
  },
  b: {
    k: 'king_b_5',
    q: 'queen_b_30',
    r: 'rook_b_32',
    b: 'bishop_b_0',
    n: 'knight_b_7',
    p: 'pawn_b_15'
  }
};

const YAW = -Math.PI / 2;

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

function findNamed(node, name) {
  if (node.getName() === name) return node;
  for (const child of node.listChildren()) {
    const hit = findNamed(child, name);
    if (hit) return hit;
  }
  return null;
}

function findParent(node, target) {
  for (const child of node.listChildren()) {
    if (child === target) return node;
    const hit = findParent(child, target);
    if (hit) return hit;
  }
  return null;
}

async function extract(side, type) {
  const doc = await io.read(src);
  const scene = doc.getRoot().listScenes()[0];
  const name = KEEP[side][type];
  const node = findNamed(scene, name);
  if (!node) throw new Error(`Missing ${name}`);

  node.setMatrix(node.getWorldMatrix().slice());
  const parent = findParent(scene, node);
  if (!parent) throw new Error(`No parent for ${name}`);
  parent.removeChild(node);
  for (const child of [...scene.listChildren()]) scene.removeChild(child);
  scene.addChild(node);

  const bounds = getBounds(node);
  const t = node.getTranslation();
  const cx = (bounds.min[0] + bounds.max[0]) / 2;
  const cz = (bounds.min[2] + bounds.max[2]) / 2;
  node.setTranslation([t[0] - cx, t[1] - bounds.min[1], t[2] - cz]);

  const height = Math.max(0.001, bounds.max[1] - bounds.min[1]);
  const wrap = doc.createNode(`piece_${side}_${type}`);
  wrap.setScale([1 / height, 1 / height, 1 / height]);
  wrap.setRotation([0, Math.sin(YAW / 2), 0, Math.cos(YAW / 2)]);
  scene.removeChild(node);
  wrap.addChild(node);
  scene.addChild(wrap);

  await doc.transform(
    prune(),
    dedup(),
    textureCompress({
      encoder: sharp,
      targetFormat: 'webp',
      resize: [1024, 1024],
      quality: 82
    })
  );

  const out = path.join(outDir, side, `${type}.glb`);
  await io.write(out, doc);
  const kb = (fs.statSync(out).size / 1024).toFixed(0);
  const b = getBounds(scene);
  const h = (b.max[1] - b.min[1]).toFixed(3);
  console.log(`${side}/${type}.glb  ${name}  ${kb} KB  h=${h} minY=${b.min[1].toFixed(3)}`);
}

for (const side of ['w', 'b']) {
  for (const type of ['k', 'q', 'r', 'b', 'n', 'p']) {
    await extract(side, type);
  }
}
