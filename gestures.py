
import math
import time


class HandMotion:
    def __init__(self):
        self.previous = None
        self.smoothed = None
        self.fast_until = 0
        self.stop_frames = 0
        self.triggered = False

    def update(self, x, y, now):
        if self.previous is None:
            self.previous = (x, y, now)
            self.smoothed = (x, y)
            return False, 0

        px, py, pt = self.previous
        dt = now - pt

        if dt <= 0:
            return False, 0

        # Smooth position to reduce tracking noise
        sx = 0.6 * self.smoothed[0] + 0.4 * x
        sy = 0.6 * self.smoothed[1] + 0.4 * y

        dx = sx - self.smoothed[0]
        dy = sy - self.smoothed[1]

        # Speed relative to screen diagonal
        speed = math.hypot(dx, dy) / dt

        self.smoothed = (sx, sy)
        self.previous = (x, y, now)

        FAST = 0.75
        STOP = 0.22

        if speed > FAST:
            self.fast_until = now + 0.45
            self.stop_frames = 0
            self.triggered = False

        elif speed < STOP and now < self.fast_until:
            self.stop_frames += 1

        else:
            self.stop_frames = 0

        # Sudden stop after fast movement
        if (
            self.stop_frames >= 3
            and not self.triggered
            and now < self.fast_until
        ):
            self.triggered = True
            return True, speed

        return False, speed


class GestureDetector:
    def __init__(self):
        self.hands = {}
        self.cooldown = 1.2
        self.last_trigger = 0

    def update(self, hand_id, x, y):
        now = time.monotonic()

        if hand_id not in self.hands:
            self.hands[hand_id] = HandMotion()

        triggered, speed = self.hands[hand_id].update(
            x, y, now
        )

        if (
            triggered
            and now - self.last_trigger > self.cooldown
        ):
            self.last_trigger = now
            return True, speed

        return False, speed

    def remove_missing(self, visible_ids):
        for hand_id in list(self.hands):
            if hand_id not in visible_ids:
                del self.hands[hand_id]
