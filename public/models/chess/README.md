# Chess piece GLB slots

Canonical filenames:

```
w/k.glb  w/q.glb  w/r.glb  w/b.glb  w/n.glb  w/p.glb
b/k.glb  b/q.glb  b/r.glb  b/b.glb  b/n.glb  b/p.glb
```

## Current set

Derived from **RetroPC Chess** by dark_igorek (CC-BY-4.0). Credit required.
See [LICENSE.txt](./LICENSE.txt).

Processed with `node scripts/process-retropc-pieces.mjs`: one mesh per type and side,
grounded, height 1. The source board is discarded. PieceMesh scales each type
to the Staunton heights and keeps the authored textures.

Previous sets (not shipped): Lewis replica (Thomas Flynn) and Poly Haven Chess Set (CC0).

## Guidelines for swaps

- Centered on origin, standing on Y=0, king ≈ 1 unit tall
- GLB with PBR preferred
- Drop files here; loader picks them up automatically
