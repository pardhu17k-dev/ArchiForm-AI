# ArchiForm AI

Local, single-floor concept modelling for modern browsers with WebGL 2 and WebAssembly. The first launch imports the bundled [Willow plan](public/Willow.svg) through the SVG parser. [Loft](public/Loft.svg) exercises an L-shaped boundary and an unknown scale. No account, API key, server-side inference or external asset host is used.

## Run

Use Node 22.12+ or Node 24 and npm. In the project folder run

```sh
npm install
npm run dev
```

Open the loopback address printed by Vite. For an installable offline copy run

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4273 --strictPort
```

Visit the preview URL while the local server is running. Wait for the service worker to activate, then install from your browser's app menu where supported. The production worker caches every file in dist, including lazy workers and OCR resources. Serve dist from the origin root over localhost or HTTPS. Opening index.html via file:// does not work. Keep the same host, port and browser profile. Development and preview use separate storage. Private mode, clearing site data or storage eviction can remove projects. Export backups before changing origins. No network connection is needed for the installed copy after the cache is ready.

## Work with plans

1. Use **New project** to upload one file up to 25 MB. Choose optional English scan OCR and furniture suggestions before selecting the file. Inspect the extracted plan, counts, labels and assumptions. The preview is reconstructed geometry. The app does not retain the original document.
2. Check **Plan details** in the right panel. When no scale is supplied the longest span is assumed to be 11 m. Choose **Calibrate scale**, click two points and enter the actual length in metres. Calibration updates plan coordinates and measured widths. Default object heights and furniture sizes remain in metres.
3. In **2D Plan** drag furniture, walls and openings. Use the pencil to draw a wall with two clicks. Escape returns to Select. Edit precise endpoints in Properties. Separate wall edits can open a room, removing its slab until its boundary closes again. Room width and depth edits shift geometry on and beyond the far edge. Check adjacent rooms and furniture afterwards.
4. Click objects in either view or the explorer. Move, Rotate and Scale expose adjustments for the selected object. Select a wall to add an opening at its midpoint, then adjust its offset from the start. Move an existing opening away from the midpoint before adding another. Use Delete, Ctrl/Cmd+Z, Ctrl/Cmd+Y and Ctrl/Cmd+S. The current session retains 50 undo steps.
5. Name recognisable rooms before placing furniture. The chair tool places an item in the selected room or searches the floor. Select the floor to change all finishes. Disable **Cutaway walls** for actual height. The roof layer is a conceptual flat cover. Choose a room before Walk to start there. Drag to look and use WASD. Settings includes speed, eye height and live diagnostics.
6. Click the project title to open, rename, duplicate or delete recent local projects. Edits autosave to IndexedDB. Export GLB or embedded glTF for textured geometry, OBJ for bare mesh, PNG for the 3D viewport and SVG for a schematic. 3D formats include visible layers at full height. JSON and .archiform both contain the complete editable plan in metres. Import either via New project. They exclude camera state, undo history and source files.

## Recognition and limitations

- SVG supports line, polyline, polygon, straight M/L/H/V/Z paths, common transforms, thin rectangle walls and text. Use data-metres on the root for metres per drawing unit and data-kind="Door" or "Window" on a segment or parent for openings on continuous walls. DXF uses LINE, LWPOLYLINE, POLYLINE, TEXT, common $INSUNITS codes and door/window layers. PDF.js reads straight path operators and text on page one, falling back to raster processing for sparse or dense linework. Export complex CAD blocks, curves, ornamental symbols and multi-page drawings as one clean high-contrast plan image per floor.
- The OpenCV worker downsamples to 1500 px, denoises, thresholds, estimates small rotations with Hough lines, checks contours and groups horizontal/vertical stroke runs. Short collinear gaps can imply openings. The geometry module joins close endpoints, splits intersections and traces bounded faces. Furniture uses simple room label, bounding box and clearance tests. OCR labels are suggestions only. Dimensions require manual confirmation. Columns and stairs can be suggested by explicit labels or inserted manually. No learned weights, automatic symbol classifier, structural assessment or construction-ready accuracy is claimed.
- Confidence values indicate rule categories, not calibrated probabilities. Complex double-line drawings, tilted scans, handwritten text, incidental lines, holes and nested or concave rooms can yield missing or extra elements. Clean drawings work best. Limit input to 800 editable wall segments. The editor supports one floor per project. Room labels and finishes can be lost when topology changes. Walk collision checks walls and door widths only. Furniture placement is approximate and manual edits can overlap. Materials are procedural. There is no BIM/IFC export.
- Rendering uses instanced meshes, cached per-scene materials, procedural 256/512/1024 px maps, quality-dependent detail and shadow maps, and demand rendering. Adaptive quality samples active frames. The browser's JS heap excludes GPU memory and some worker memory. Quality switching cannot certify device capabilities. No full benchmark on a 4 GB integrated GPU was performed.

## Optional segmentation adapter

No validated, redistributable architectural ONNX checkpoint is included. OpenCV is the active recognition provider. A future local adapter can consume the same ImageData as src/vision.worker.ts and return the Drawing contract exported from src/parse.ts.

```ts
import type { Drawing } from './src/parse'
interface LocalSegmentation {
  recognise(image: ImageData, signal: AbortSignal): Promise<Drawing>
}
```

Bundle a licensed model, its preprocessing manifest and ONNX Runtime Web WASM assets in the local build before enabling a provider. Load only same-origin assets. Run in a worker, preserve the pixel transform, vectorise masks to centre lines in input pixel coordinates, use t for stroke width, attach Door or Window as kind to opening segments, and set raster to true. Supply label positions in the same coordinate system. Pass the result to reconstruct and validate. Extend the schema to retain actual model scores separately before showing any inference confidence. Compare held-out drawings and dimensions against the OpenCV path before enabling quantised weights. No ONNX runtime is shipped with this version.

## Local measurements

Windows, Node 24.11, headless Edge with Playwright at 1440 × 900. These are individual observations from automated tests, not hardware guarantees.

- The production directory contained 26 files totalling 20,628,443 bytes including all offline assets.
- The Willow sample in Balanced mode reported 18,698 triangles, 46 draw calls, three textures and a 13 MB browser JS heap in a production run. This is not a measurement of total resident memory.
- One production run processed Willow in 20 ms. A generated 800 × 600 PNG containing five walls and the word Office took 2.87 seconds including local OCR with networking disabled.
- An automated production orbit in Balanced mode reported 16 FPS and 62 ms per sampled frame. A separate development run reported 22 FPS and 45 ms. Both were below the target. Playwright input timing and headless rendering affect this value. The 30 FPS goal remains unverified on representative integrated graphics.

## Verification

```sh
npm test
npm run build
npm run e2e
```

Playwright defaults to Edge on Windows. Elsewhere install the test browser with npx playwright install chromium. Set PW_CHANNEL to chromium to override Edge. Tests use a disposable browser profile and a local preview server on 127.0.0.1 port 4286. Production caches are independent of development assets. See tests and src/core.test.ts for synthetic fixtures and assertions.


