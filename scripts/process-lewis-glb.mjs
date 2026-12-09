/**
 * Replica Lewis Chess Pieces on Chessboard
 * by Thomas Flynn (@nebulousflynn)
 * https://sketchfab.com/3d-models/replica-lewis-chess-pieces-on-chessboard-95a5545c8cd34042af8579d0cf972373
 *
 * Extracts one mesh per type and side into public/models/chess/{w|b}/{k,q,r,b,n,p}.glb.
 * The chessboard in the source scene is discarded. Each piece is grounded,
 * centered, and scaled to 1 unit tall. PieceMesh applies the Staunton heights.
 *
 * White faces −Z (yaw 180°) and black faces +Z, matching the board.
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
  path.join(process.env.USERPROFILE || '', 'Downloads', 'replica_lewis_chess_pieces_on_chessboard.glb');
const outDir = path.join(root, 'public/models/chess');

const KEEP = {
  w: {
    k: 'King WHITE_2',
    q: 'Queen WHITE_5',
    r: 'Castle WHITE_1',
    b: 'Bishop WHITE_0',
    n: 'Knight WHITE_3',
    p: 'Mesh_0.001_6'
  },
  b: {
    k: 'King BLACK_21',
    q: 'Queen BLACK_25',
    r: 'Castle BLACK_19',
    b: 'Bishop BLACK_17',
    n: 'Knight BLACK_22',
    p: 'Pawn BLACK_24'
  }
};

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
  console.log(`${side}/${type}.glb  ${name}  ${kb} KB`);
}

for (const side of ['w', 'b']) {
  for (const type of ['k', 'q', 'r', 'b', 'n', 'p']) {
    await extract(side, type);
  }
}
