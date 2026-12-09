/**
 * Isometric office by Companion_Cube
 * https://sketchfab.com/3d-models/isometric-office-d31464eed8044190911b221648aca432
 * CC-BY-4.0
 *
 * Centers the room on the origin, grounds the floor, drops the high-poly
 * door handles, and clears the furniture that would sit under the playable board.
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
  path.join(process.env.USERPROFILE || '', 'Downloads', 'isometric_office.glb');
const out = path.join(root, 'public/models/office.glb');

/**
 * Local meters around the room center. Runtime scale is 9, so the playable
 * board (~6.9 world units) covers about 0.4 m of the model. 0.7 m clears
 * the frame and leaves the surrounding desks in place.
 */
const CLEAR = 0.7;

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

function findNamed(node, name) {
  if (node.getName() === name) return node;
  for (const child of node.listChildren()) {
    const hit = findNamed(child, name);
    if (hit) return hit;
  }
  return null;
}

function removeNamed(node, pred, removed) {
  for (const child of [...node.listChildren()]) {
    if (pred(child)) {
      node.removeChild(child);
      removed.push(child.getName());
    } else {
      removeNamed(child, pred, removed);
    }
  }
}

const doc = await io.read(src);
const scene = doc.getRoot().listScenes()[0];

const removedHandles = [];
removeNamed(
  scene,
  (n) => {
    const name = n.getName() || '';
    return (
      name.startsWith('Handle') ||
      /^Cube\.22[5-7]_/.test(name) ||
      name === 'Cabinet1.027_521'
    );
  },
  removedHandles
);

const before = getBounds(scene);
const cx = (before.min[0] + before.max[0]) / 2;
const cz = (before.min[2] + before.max[2]) / 2;
const floor = findNamed(scene, 'Floor_2');
const floorTop = floor ? getBounds(floor).max[1] : before.min[1];

const model = findNamed(scene, 'Sketchfab_model') || scene.listChildren()[0];
const t = model.getTranslation();
model.setTranslation([t[0] - cx, t[1] - floorTop, t[2] - cz]);

const gltfRoot = findNamed(scene, 'GLTF_SceneRootNode');
const removedProps = [];
if (gltfRoot) {
  for (const child of [...gltfRoot.listChildren()]) {
    const name = child.getName() || '';
    if (/^(Room_1|Floor|Baseboard)/.test(name)) continue;
    const b = getBounds(child);
    const overlaps =
      b.max[0] > -CLEAR && b.min[0] < CLEAR && b.max[2] > -CLEAR && b.min[2] < CLEAR;
    const span = Math.max(b.max[0] - b.min[0], b.max[2] - b.min[2]);
    if (overlaps && span < 8) {
      gltfRoot.removeChild(child);
      removedProps.push(name);
    }
  }
}

await doc.transform(
  prune(),
  dedup(),
  textureCompress({
    encoder: sharp,
    targetFormat: 'webp',
    resize: [1024, 1024],
    quality: 80
  })
);

fs.mkdirSync(path.dirname(out), { recursive: true });
await io.write(out, doc);

const after = getBounds(doc.getRoot().listScenes()[0]);
const tris = doc
  .getRoot()
  .listMeshes()
  .reduce(
    (n, m) => n + m.listPrimitives().reduce((a, p) => a + (p.getIndices()?.getCount() || 0) / 3, 0),
    0
  );
const mb = (fs.statSync(out).size / (1024 * 1024)).toFixed(2);
console.log(
  `office.glb ${mb} MB  tris ${Math.round(tris)}  size ${after.max.map((v, i) => +(v - after.min[i]).toFixed(2)).join(' x ')}`
);
console.log('handles removed', removedHandles.length);
console.log('props cleared', removedProps.join(', ') || '(none)');
