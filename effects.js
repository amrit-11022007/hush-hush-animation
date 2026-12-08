const SPARKLE_SIZES = Array.from(
  { length: 18 },
  (_, i) => 2 + ((i * 7 + 3) % 4)
);

const LETTER_TILTS = [-0.14, 0.1, -0.09, 0.13, 0, -0.12, 0.11, -0.13, 0.12];

/**
 * Elastic overshoot curve for a snappy cartoon bubble pop-in.
 * @param {number} t Progress in [0, 1]
 */
function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Draws the animated bubbly "HUSH HUSH" text and sparkles on the left or right.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 * @param {number} startTimeSec Start time in seconds (performance.now() / 1000)
 * @param {number} nowSec Current time in seconds
 * @param {"left" | "right"} side Which side of the frame to place the text
 * @returns {boolean} True while animation is still active
 */
export function drawHush(ctx, width, height, startTimeSec, nowSec, side = "right") {
  const duration = 2.0;
  const elapsed = nowSec - startTimeSec;
  if (elapsed < 0 || elapsed > duration) {
    return false;
  }

  const progress = elapsed / duration;
  const popProgress = Math.min(1, elapsed / 0.28);
  const popScale = easeOutBack(popProgress);
  const wobbleScale = 1 + 0.06 * Math.sin(elapsed * 9);
  const fadeScale = 1 - progress * 0.1;
  const scale = popScale * wobbleScale * fadeScale;

  const fontSize = Math.max(18, Math.round(68 * scale));
  const alpha = Math.min(1, (1 - progress) * 3) * 0.96;

  const text = "HUSH HUSH";
  const chars = [...text];

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `700 ${fontSize}px "JetBrainsMono", monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.miterLimit = 2;

  // Measure each character to lay out a bouncy curved word
  const charWidths = chars.map((ch) =>
    ch === " " ? fontSize * 0.35 : ctx.measureText(ch).width * 0.94
  );
  const totalWidth = charWidths.reduce((sum, w) => sum + w, 0);

  const margin = 28;
  const targetCx = side === "left" ? width * 0.27 : width * 0.73;
  const minCx = totalWidth / 2 + margin;
  const maxCx = width - totalWidth / 2 - margin;
  const cx =
    minCx <= maxCx ? Math.min(maxCx, Math.max(minCx, targetCx)) : width / 2;
  const cy = height * 0.48 + Math.sin(elapsed * 5) * 8;

  // Orbiting golden sparkles around the bubble text
  ctx.fillStyle = "rgba(255, 240, 170, 0.92)";
  for (let i = 0; i < 18; i += 1) {
    const angle = i * 2.4 + elapsed * 1.4;
    const radiusX = totalWidth * 0.48 + 45 * Math.sin(elapsed * 4 + i);
    const radiusY = fontSize * 0.95 + 35 * Math.cos(elapsed * 3.5 + i);
    const sx = cx + Math.cos(angle) * radiusX;
    const sy = cy + Math.sin(angle) * radiusY;

    ctx.beginPath();
    ctx.arc(sx, sy, SPARKLE_SIZES[i], 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw each character with a playful wave, tilt, and puffy bubble outline
  let cursorX = cx - totalWidth / 2;
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    const cw = charWidths[i];
    const charX = cursorX + cw / 2;
    cursorX += cw;

    if (ch === " ") {
      continue;
    }

    const norm = (i / (chars.length - 1)) * 2 - 1; // -1 .. +1
    const archY = (norm * norm - 0.5) * fontSize * 0.32;
    const bounceY = Math.sin(elapsed * 10 + i * 0.85) * (fontSize * 0.12);
    const charY = cy + archY + bounceY;
    const tilt =
      (LETTER_TILTS[i % LETTER_TILTS.length] || 0) +
      Math.sin(elapsed * 7 + i * 1.2) * 0.08;
    const charScale = 1 + 0.08 * Math.sin(elapsed * 8 + i * 0.9);

    ctx.save();
    ctx.translate(charX, charY);
    ctx.rotate(tilt);
    ctx.scale(charScale, charScale);

    // Soft cartoon drop shadow
    ctx.save();
    ctx.translate(4, 6);
    ctx.lineWidth = Math.max(6, fontSize * 0.24);
    ctx.strokeStyle = "rgba(20, 10, 0, 0.55)";
    ctx.strokeText(ch, 0, 0);
    ctx.restore();

    // Outer puffy bubble outline + golden glow
    ctx.save();
    ctx.shadowColor = "rgba(255, 185, 30, 0.95)";
    ctx.shadowBlur = 20;
    ctx.lineWidth = Math.max(6, fontSize * 0.24);
    ctx.strokeStyle = "#4a1f00";
    ctx.strokeText(ch, 0, 0);
    ctx.restore();

    // Inner bright rim for extra bubble depth
    ctx.lineWidth = Math.max(3, fontSize * 0.1);
    ctx.strokeStyle = "#ffdf6b";
    ctx.strokeText(ch, 0, 0);

    // Glossy golden-orange bubble gradient fill
    const gradient = ctx.createLinearGradient(0, -fontSize * 0.5, 0, fontSize * 0.5);
    gradient.addColorStop(0, "#fffbe0");
    gradient.addColorStop(0.45, "#ffd447");
    gradient.addColorStop(1, "#ff8c2b");
    ctx.fillStyle = gradient;
    ctx.fillText(ch, 0, 0);

    ctx.restore();
  }

  ctx.restore();
  return true;
}
