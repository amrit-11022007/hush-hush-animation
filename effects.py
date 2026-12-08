import cv2
import numpy as np
import math
import random
from PIL import Image, ImageDraw, ImageFont, ImageFilter


def draw_hush(frame, start_time):
    h, w = frame.shape[:2]
    elapsed = __import__("time").monotonic() - start_time

    # Animation duration
    duration = 2.0

    if elapsed > duration:
        return frame

    progress = elapsed / duration

    # Zoom and bounce
    scale = 1.0 + 0.22 * math.sin(progress * math.pi)
    scale *= (1 - progress * 0.12)

    font_size = int(85 * scale)

    try:
        font = ImageFont.truetype(
            "assets/JetBrainsMonoNerdFont-Bold.ttf", font_size
        )
    except OSError:
        font = ImageFont.truetype(
            "/usr/share/fonts/TTF/DejaVuSans-Bold.ttf",
            font_size
        )

    text = "HUSH HUSH"

    # Transparent canvas
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)

    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]

    x = (w - tw) // 2
    y = int(h * 0.5 - th / 2)

    # Create text mask
    mask = Image.new("L", (w, h), 0)
    md = ImageDraw.Draw(mask)
    md.text((x, y), text, font=font, fill=255)

    # Golden gradient
    gradient = Image.new("RGBA", (w, h))
    pixels = gradient.load()

    for py in range(max(0, y), min(h, y + th + 5)):
        ratio = (py - y) / max(th, 1)

        color = (
            int(255),
            int(245 - ratio * 65),
            int(120 - ratio * 65),
            255
        )

        for px in range(max(0, x), min(w, x + tw + 5)):
            pixels[px, py] = color

    gradient.putalpha(mask)

    # Golden glow
    glow = mask.filter(ImageFilter.GaussianBlur(18))

    glow_layer = Image.new(
        "RGBA", (w, h), (255, 190, 30, 0)
    )
    glow_layer.putalpha(glow)

    layer.alpha_composite(glow_layer)
    layer.alpha_composite(gradient)

    # Sparkles
    sparkle_draw = ImageDraw.Draw(layer)

    random.seed(42)

    for i in range(18):
        angle = i * 2.4
        radius = 110 + 65 * math.sin(elapsed * 4 + i)

        sx = int(w / 2 + math.cos(angle) * radius)
        sy = int(h / 2 + math.sin(angle) * radius)

        size = random.randint(2, 5)

        sparkle_draw.ellipse(
            (sx-size, sy-size, sx+size, sy+size),
            fill=(255, 240, 170, 230)
        )

    # Fade out
    alpha = int(255 * min(1, (1-progress) * 3))
    layer.putalpha(
        layer.getchannel("A").point(
            lambda p: p * alpha // 255
        )
    )

    overlay = np.array(layer)
    alpha_mask = (overlay[:, :, 3:4].astype(np.float32) / 255.0) * 0.9
    overlay_bgr = cv2.cvtColor(
        overlay[:, :, :3],
        cv2.COLOR_RGB2BGR
    ).astype(np.float32)

    blended = frame.astype(np.float32) * (1.0 - alpha_mask) + overlay_bgr * alpha_mask
    return np.clip(blended, 0, 255).astype(np.uint8)
