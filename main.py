from pathlib import Path
import time

import cv2
import mediapipe as mp
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision

from gestures import GestureDetector
from effects import draw_hush

MODEL_PATH = Path(__file__).resolve().parent / "assets" / "hand_landmarker.task"
PHONECAMERAURL = "http://192.168.1.3:8080/video"
cap = cv2.VideoCapture(PHONECAMERAURL)
if not cap.isOpened():
    raise RuntimeError("Failed to open camera (index 0)")

options = vision.HandLandmarkerOptions(
    base_options=mp_python.BaseOptions(model_asset_path=str(MODEL_PATH)),
    running_mode=vision.RunningMode.VIDEO,
    num_hands=2,
    min_hand_detection_confidence=0.65,
    min_hand_presence_confidence=0.65,
    min_tracking_confidence=0.65,
)

hand_landmarks_style = vision.drawing_styles.get_default_hand_landmarks_style()
hand_connections_style = vision.drawing_styles.get_default_hand_connections_style()

detector = GestureDetector()

effect_start = None
effect_duration = 2.0
last_timestamp_ms = -1

try:
    with vision.HandLandmarker.create_from_options(options) as landmarker:

        while cap.isOpened():

            success, frame = cap.read()

            if not success:
                break

            frame = cv2.flip(frame, 1)
            h, w = frame.shape[:2]

            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
            timestamp_ms = max(last_timestamp_ms + 1, int(time.monotonic() * 1000))
            last_timestamp_ms = timestamp_ms

            results = landmarker.detect_for_video(mp_image, timestamp_ms)

            visible = set()

            if results.hand_landmarks:

                for index, hand_landmarks in enumerate(results.hand_landmarks):

                    # Separate tracking identities
                    handedness_list = (
                        results.handedness[index]
                        if results.handedness and index < len(results.handedness)
                        else []
                    )
                    hand_id = (
                        handedness_list[0].category_name
                        or handedness_list[0].display_name
                        or f"Hand{index}"
                        if handedness_list
                        else f"Hand{index}"
                    )

                    visible.add(hand_id)

                    vision.drawing_utils.draw_landmarks(
                        frame,
                        hand_landmarks,
                        vision.HandLandmarksConnections.HAND_CONNECTIONS,
                        hand_landmarks_style,
                        hand_connections_style,
                    )

                    # Palm centre
                    palm = hand_landmarks[9]

                    x = palm.x
                    y = palm.y

                    cx = int(x * w)
                    cy = int(y * h)

                    # Bounding square
                    xs = [lm.x for lm in hand_landmarks]
                    ys = [lm.y for lm in hand_landmarks]

                    side = int(
                        max(
                            (max(xs) - min(xs)) * w,
                            (max(ys) - min(ys)) * h,
                        ) * 1.3
                    )

                    cv2.rectangle(
                        frame,
                        (cx - side // 2, cy - side // 2),
                        (cx + side // 2, cy + side // 2),
                        (0, 255, 100),
                        2,
                    )

                    # Gesture detection
                    triggered, speed = detector.update(hand_id, x, y)

                    cv2.putText(
                        frame,
                        f"{hand_id}: {speed:.2f}",
                        (cx, cy - side // 2 - 10),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        0.6,
                        (0, 255, 100),
                        2,
                    )

                    if triggered:
                        effect_start = time.monotonic()

            detector.remove_missing(visible)

            # Animated overlay
            if effect_start is not None:
                if time.monotonic() - effect_start < effect_duration:
                    frame = draw_hush(frame, effect_start)
                else:
                    effect_start = None

            cv2.imshow("HUSH HUSH", frame)

            if cv2.waitKey(1) & 0xFF == ord("q"):
                break
finally:
    cap.release()
    cv2.destroyAllWindows()
