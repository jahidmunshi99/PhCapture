# Camera background model

`selfie_segmenter.tflite` finds the person in a camera picture so PhCapture can
blur or replace the background (CAM-09). It runs on the user's computer; no
picture leaves the machine.

| | |
|---|---|
| Model | MediaPipe Selfie Segmenter (square, 256 × 256, float16), version 1 |
| Source | https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite |
| Licence | Apache License 2.0 (MediaPipe models and `@mediapipe/tasks-vision`) |
| SHA-256 | `191ac9529ae506ee0beefa6b2c945a172dab9d07d1e802a290a4e4038226658b` |

The runtime (`vision_wasm_internal.js` and `.wasm`) comes from the
`@mediapipe/tasks-vision` npm package. Both are copied into installed builds
by `electron-builder.yml` and served only through `src/main/asset-protocol.js`.

The MediaPipe library contains an optional usage-logging call to a Google
endpoint. PhCapture's Content Security Policy only allows connections to the
app itself, so that call cannot leave the computer.
