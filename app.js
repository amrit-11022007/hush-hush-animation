import {
  DrawingUtils,
  FilesetResolver,
  HandLandmarker,
} from "./node_modules/@mediapipe/tasks-vision/vision_bundle.mjs";
import { GestureDetector } from "./gestures.js";
import { drawHush } from "./effects.js";

const PALM_INDICES = [0, 5, 9, 13, 17];
const EFFECT_DURATION_SEC = 2.0;

const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const startBtn = document.getElementById("startBtn");
const testBtn = document.getElementById("testBtn");
const statusEl = document.getElementById("status");

const detector = new GestureDetector();
const drawingUtils = new DrawingUtils(ctx);

let handLandmarker = null;
let audioCtx = null;
let hushBuffer = null;
let effectStartSec = null;
let effectSide = "right";
let lastVideoTime = -1;
let lastAnnotations = [];
let running = false;

async function initAudio() {
  if (!audioCtx) {
    audioCtx = new AudioContext();
  }
  if (audioCtx.state === "suspended") {
    await audioCtx.resume();
  }
  if (!hushBuffer) {
    const response = await fetch("./assets/hushhush.wav");
    if (!response.ok) {
      throw new Error(`Failed to load audio (${response.status})`);
    }
    const arrayBuffer = await response.arrayBuffer();
    hushBuffer = await audioCtx.decodeAudioData(arrayBuffer);
  }
}

function playHush() {
  if (!audioCtx || !hushBuffer) {
    return;
  }
  const source = audioCtx.createBufferSource();
  source.buffer = hushBuffer;
  source.connect(audioCtx.destination);
  source.start(0);
}

async function initHandLandmarker() {
  if (handLandmarker) {
    return;
  }
  const vision = await FilesetResolver.forVisionTasks(
    "./node_modules/@mediapipe/tasks-vision/wasm"
  );
  handLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: "./assets/hand_landmarker.task",
    },
    runningMode: "VIDEO",
    numHands: 2,
    minHandDetectionConfidence: 0.65,
    minHandPresenceConfidence: 0.65,
    minTrackingConfidence: 0.65,
  });
}

function getPalmCenter(landmarks) {
  let sumX = 0;
  let sumY = 0;
  for (const idx of PALM_INDICES) {
    sumX += landmarks[idx].x;
    sumY += landmarks[idx].y;
  }
  return {
    x: sumX / PALM_INDICES.length,
    y: sumY / PALM_INDICES.length,
  };
}

function renderFrame() {
  if (!running) {
    return;
  }

  const w = video.videoWidth;
  const h = video.videoHeight;
  if (w > 0 && h > 0) {
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    // Mirror video horizontally like a selfie camera
    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, w, h);
    ctx.restore();

    const nowMs = performance.now();
    const nowSec = nowMs / 1000;

    if (video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;
      const results = handLandmarker.detectForVideo(video, nowMs);
      const visible = new Set();
      const nextAnnotations = [];

      if (results.landmarks && results.landmarks.length > 0) {
        for (let i = 0; i < results.landmarks.length; i += 1) {
          const rawLandmarks = results.landmarks[i];
          // Convert landmarks into mirrored canvas coordinates
          const mirrored = rawLandmarks.map((lm) => ({
            ...lm,
            x: 1 - lm.x,
          }));

          const handednessEntry = results.handedness?.[i]?.[0];
          const baseLabel =
            handednessEntry?.categoryName ||
            handednessEntry?.displayName ||
            `Hand${i}`;
          const handId = visible.has(baseLabel) ? `${baseLabel}-${i}` : baseLabel;
          visible.add(handId);

          // Square centered directly on the palm
          const palm = getPalmCenter(mirrored);
          const { triggered, speed } = detector.update(
            handId,
            palm.x,
            palm.y,
            nowSec
          );

          if (triggered) {
            effectStartSec = nowSec;
            effectSide = palm.x < 0.5 ? "left" : "right";
            playHush();
          }

          nextAnnotations.push({ mirrored, palm, handId, speed });
        }
      }

      detector.removeMissing(visible, nowSec);
      lastAnnotations = nextAnnotations;
    }

    for (const { mirrored, palm, handId, speed } of lastAnnotations) {
      drawingUtils.drawConnectors(
        mirrored,
        HandLandmarker.HAND_CONNECTIONS,
        { color: "#00ff88", lineWidth: 2 }
      );
      drawingUtils.drawLandmarks(mirrored, {
        color: "#ffffff",
        fillColor: "#00ff88",
        radius: 3,
      });

      const cx = Math.round(palm.x * w);
      const cy = Math.round(palm.y * h);

      let minX = 1;
      let maxX = 0;
      let minY = 1;
      let maxY = 0;
      for (const lm of mirrored) {
        if (lm.x < minX) minX = lm.x;
        if (lm.x > maxX) maxX = lm.x;
        if (lm.y < minY) minY = lm.y;
        if (lm.y > maxY) maxY = lm.y;
      }

      const side = Math.max(
        48,
        Math.round(Math.max((maxX - minX) * w, (maxY - minY) * h) * 1.3)
      );

      ctx.save();
      ctx.strokeStyle = "rgb(0, 255, 100)";
      ctx.lineWidth = 3;
      ctx.strokeRect(
        cx - Math.floor(side / 2),
        cy - Math.floor(side / 2),
        side,
        side
      );

      ctx.fillStyle = "rgb(0, 255, 100)";
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '700 18px "JetBrainsMono", monospace';
      ctx.fillText(
        `${handId}: ${speed.toFixed(2)}`,
        cx - Math.floor(side / 2),
        Math.max(24, cy - Math.floor(side / 2) - 10)
      );
      ctx.restore();
    }

    if (effectStartSec !== null) {
      const nowSec = performance.now() / 1000;
      if (nowSec - effectStartSec < EFFECT_DURATION_SEC) {
        drawHush(ctx, w, h, effectStartSec, nowSec, effectSide);
      } else {
        effectStartSec = null;
      }
    }
  }

  requestAnimationFrame(renderFrame);
}

async function start() {
  startBtn.disabled = true;
  try {
    statusEl.textContent = "Loading hand model & audio...";
    await Promise.all([
      initAudio(),
      initHandLandmarker(),
      document.fonts.load('700 85px "JetBrainsMono"').catch(() => {}),
    ]);
    await document.fonts.ready;

    statusEl.textContent = "Opening camera...";
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();

    running = true;
    testBtn.hidden = false;
    statusEl.textContent = "Running — move your palm fast and stop!";
    requestAnimationFrame(renderFrame);
  } catch (err) {
    console.error(err);
    statusEl.textContent = `Error: ${err.message}`;
    startBtn.disabled = false;
  }
}

testBtn.addEventListener("click", () => {
  effectStartSec = performance.now() / 1000;
  if (lastAnnotations.length > 0) {
    effectSide = lastAnnotations[0].palm.x < 0.5 ? "left" : "right";
  } else {
    effectSide = effectSide === "left" ? "right" : "left";
  }
  playHush();
});

startBtn.addEventListener("click", start);
