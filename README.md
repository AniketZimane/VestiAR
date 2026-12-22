# Virtual Fitting Room (prototype)

Photo/video body scan, 3D avatar, garment try-on, fit map, size recommendation and live AR.
It runs entirely in the browser; photos and video are not uploaded.

## Run
Needs Node 18+.

    npm install
    npm start          # open http://localhost:8080 in Chrome or Edge
    npm test

The first scan downloads Google's pose model. To run offline, save
`pose_landmarker_full.task` (MediaPipe Pose Landmarker, "Full") into `models/`.
Phones need HTTPS for the camera, so host it on an HTTPS site to test on a phone.

## Try from a shopping link
Paste a product page or picture link, pick the picture, then add your photo or open the camera.
Some shops block automated requests; upload a screenshot of the garment in that case.

**Smart fit** (`js/warp.js`, no key needed) finds the garment's shoulders, underarms, sleeves or legs and hem,
warps each part to your pose with a triangle mesh, sizes it from your measurements, applies your photo's
lighting and keeps face, hair and forearms in front. It is geometry, not a generative model: it does not
invent folds, and it cannot remove old clothing that sticks out past the new garment.

Optional: for an AI-generated picture, create a key at fashn.ai (paid per image) and start with:

    FASHN_API_KEY=your_key npm start                 # macOS / Linux
    $env:FASHN_API_KEY="your_key"; npm start         # Windows PowerShell

Your photo is uploaded to FASHN only when you click that button. Keep the key out of your code.

## Capture tips
- Fitted clothes, plain background, good light, whole body including feet in frame.
- Camera at waist height, 2 to 3 m away, arms slightly away from the body.
- Front AND side photo, or a video of a slow full turn.

## Modules
| File | Job |
|---|---|
| js/pose.js | MediaPipe pose landmarks and body mask |
| js/scan.js | Photo, video and webcam capture |
| js/measure.js | Landmarks + mask to measurements |
| js/body.js | Parametric 3D avatar |
| js/fabric.js | Fabric materials and patterns |
| js/garment.js | 3D garments and fit-map colours |
| js/fit.js | Ease per area and size recommendation |
| js/viewer.js | Rotatable 3D view |
| js/linktryon.js, js/cutout.js, lib/ | Shopping link try-on |
| js/ar.js | Live camera overlay |
| js/segment.js, js/retexture.js, js/mirror.js | Mirror mode: new fabric on your real clothes |
| js/app.js | Connects the UI to the modules |
| data/catalog.json | Garments, size charts, fit rules |

## Your own garments
Edit `data/catalog.json`. `sizes` are garment measurements in cm (not body sizes),
`rules` give min / ideal / max ease for each area, `stretch` is a fraction (0.06 = 6%).
The included charts and rules are made-up samples.

## Limits
- Measurements are estimates from silhouettes and can be off by several cm. Users should check them.
  No accuracy testing against tape measurements has been done.
- The avatar is built from measurements. It is not a photo-real scan and has no face or skin texture.
- Garments are shaped surfaces without cloth physics, so drape and wrinkles are not simulated.
- AR overlays the garment on the video. It does not hide your real clothes or handle arms crossing in front.

## Next steps for production
1. Validate measurements on real people against a tape measure and calibrate the ratios.
2. SMPL-style body model for realistic shape (check its commercial licence).
3. Real garment models (GLB) and cloth simulation.
4. Backend for brand catalogues, saved profiles and fit feedback.
