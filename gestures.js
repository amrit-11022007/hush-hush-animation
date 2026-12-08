/**
 * Detects a fast hand movement followed by a sudden stop per hand ID.
 */
export class HandMotion {
  constructor() {
    this.previous = null;
    this.smoothed = null;
    this.fastUntil = 0;
    this.stopSince = null;
    this.triggered = false;
    this.lastSeen = 0;
  }

  /**
   * Update tracking state with normalized palm coordinates in [0, 1].
   * @param {number} x
   * @param {number} y
   * @param {number} now Seconds timestamp
   * @returns {{ triggered: boolean, speed: number }}
   */
  update(x, y, now) {
    this.lastSeen = now;

    if (this.previous === null) {
      this.previous = { x, y, t: now };
      this.smoothed = { x, y };
      return { triggered: false, speed: 0 };
    }

    const dt = now - this.previous.t;
    if (dt <= 0) {
      return { triggered: false, speed: 0 };
    }

    // Light smoothing: responsive enough to settle quickly on stop
    const sx = 0.35 * this.smoothed.x + 0.65 * x;
    const sy = 0.35 * this.smoothed.y + 0.65 * y;

    const dx = sx - this.smoothed.x;
    const dy = sy - this.smoothed.y;
    const speed = Math.hypot(dx, dy) / dt;

    this.smoothed = { x: sx, y: sy };
    this.previous = { x, y, t: now };

    const FAST = 0.55;
    const STOP = 0.25;
    const FAST_WINDOW_SEC = 0.75;
    const STOP_HOLD_SEC = 0.06;

    if (speed > FAST) {
      this.fastUntil = now + FAST_WINDOW_SEC;
      this.stopSince = null;
      this.triggered = false;
    } else if (speed < STOP && now < this.fastUntil) {
      if (this.stopSince === null) {
        this.stopSince = now;
      }
    } else {
      this.stopSince = null;
    }

    if (
      this.stopSince !== null &&
      now - this.stopSince >= STOP_HOLD_SEC &&
      !this.triggered &&
      now < this.fastUntil
    ) {
      this.triggered = true;
      return { triggered: true, speed };
    }

    return { triggered: false, speed };
  }
}

/**
 * Tracks multiple hands independently with a shared trigger cooldown.
 */
export class GestureDetector {
  constructor(cooldown = 1.2) {
    this.hands = new Map();
    this.cooldown = cooldown;
    this.lastTrigger = 0;
  }

  update(handId, x, y, now = performance.now() / 1000) {
    if (!this.hands.has(handId)) {
      this.hands.set(handId, new HandMotion());
    }

    const { triggered, speed } = this.hands.get(handId).update(x, y, now);
    if (triggered && now - this.lastTrigger > this.cooldown) {
      this.lastTrigger = now;
      return { triggered: true, speed };
    }

    return { triggered: false, speed };
  }

  removeMissing(visibleIds, now = performance.now() / 1000) {
    // Keep hand state briefly across fast-motion blur frames
    for (const [handId, motion] of this.hands.entries()) {
      if (!visibleIds.has(handId) && now - motion.lastSeen > 0.4) {
        this.hands.delete(handId);
      }
    }
  }
}
