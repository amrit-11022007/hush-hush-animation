# HUSH HUSH

Real-time hand-gesture detection powered by MediaPipe Hand Landmarker. Move a hand quickly across the frame and stop suddenly to trigger an animated **"HUSH HUSH"** golden text + sparkle overlay (with sound in the web app).

The repository includes both a **browser-based web app** (recommended) and a **Python/OpenCV desktop script**.

---

## How It Works

1. Tracks up to 2 hands in real time using MediaPipe's `hand_landmarker.task` model.
2. Computes smoothed normalized palm velocity per hand and displays a bounding box and live speed readout.
3. Detects a **fast movement followed by a sudden stop** (with a `1.2s` cooldown between triggers):
   - **Web (`gestures.js`)**: speed `> 0.55` followed by `< 0.25` held for `0.06s` within a `0.75s` window.
   - **Python (`gestures.py`)**: speed `> 0.75` followed by `< 0.22` for `3` consecutive frames within a `0.45s` window.
4. Triggers a 2-second **"HUSH HUSH"** overlay (and plays `assets/hushhush.wav` in the web app).

---

## Project Structure

```text
hush-hush/
├── index.html          # Web app UI
├── styles.css          # Dark theme & responsive 16:9 canvas layout
├── app.js              # Webcam capture, MediaPipe WASM inference, Web Audio playback
├── gestures.js         # JS motion & sudden-stop gesture detector
├── effects.js          # Animated bubbly golden "HUSH HUSH" & sparkles canvas effect
├── server.py           # Local HTTP server with MIME types for .mjs/.wasm/.task/.ttf/.wav
├── package.json        # Node dependencies (@mediapipe/tasks-vision)
├── main.py             # Python/OpenCV webcam loop & MediaPipe inference
├── gestures.py         # Python motion & sudden-stop gesture detector
├── effects.py          # Pillow + OpenCV golden gradient, glow & sparkles overlay
├── audio.py            # pygame audio helper for assets/hushhush.wav
├── requirements.txt    # Python dependencies
└── assets/
    ├── hand_landmarker.task
    ├── hushhush.wav
    └── JetBrainsMonoNerdFont-Bold.ttf
```

---

## Quick Start (Web App)

### Prerequisites
- [Node.js](https://nodejs.org/) & `npm` (used to install `@mediapipe/tasks-vision` locally)
- Python 3 (for `server.py`)
- A webcam and a modern browser with WebAssembly & WebRTC (`getUserMedia`) support

### Setup & Run

1. Install the frontend MediaPipe package:
   ```bash
   npm install
   ```

2. Start the local server:
   ```bash
   python3 server.py
   ```
   This serves the app at `http://127.0.0.1:8000/` and opens it in your default browser.

3. Click **Start Camera**, grant webcam permission, then swipe your palm quickly and stop suddenly to trigger the effect (or click **Test HUSH** to preview the animation and audio).

---

## Python / OpenCV Version

### Prerequisites
- Python 3
- Dependencies listed in `requirements.txt` (`mediapipe`, `numpy`, `opencv-python`, `pillow`, `pygame`)

### Setup & Run

1. Create and activate a virtual environment, then install dependencies:
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   ```

2. Configure the camera source in `main.py` if needed:
   - By default, `PHONECAMERAURL` in `main.py` is set to `"http://192.168.1.3:8080/video"` (for a phone IP webcam stream).
   - To use your computer's built-in webcam instead, change `cv2.VideoCapture(PHONECAMERAURL)` to `cv2.VideoCapture(0)`.

3. Run the script:
   ```bash
   python main.py
   ```
   Press `q` while the `"HUSH HUSH"` window is focused to quit.
