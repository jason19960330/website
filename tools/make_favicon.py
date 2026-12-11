#!/usr/bin/env python3
"""
生成站点根目录 favicon.ico（16/32/48 多尺寸），视觉与 assets/favicon.svg 保持一致：
天蓝 (#38bdf8) → 靛蓝 (#6366f1) 对角渐变圆角底 + 白色粗体 WT。

运行：
    python3 tools/make_favicon.py
"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'favicon.ico')
FONT_CANDIDATES = [
    '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
    '/System/Library/Fonts/Helvetica.ttc',
    '/System/Library/Fonts/PingFang.ttc',
]


def load_font(size):
    for path in FONT_CANDIDATES:
        if os.path.exists(path):
            try:
                idx = 4 if path.endswith('PingFang.ttc') else 0
                return ImageFont.truetype(path, size, index=idx)
            except Exception:
                try:
                    return ImageFont.truetype(path, size)
                except Exception:
                    continue
    return ImageFont.load_default()


def render_icon(size=256):
    c1 = (0x38, 0xBD, 0xF8)
    c2 = (0x63, 0x66, 0xF1)
    grad = Image.new('RGBA', (size, size))
    px = grad.load()
    denom = max(1, (size - 1) * 2)
    for y in range(size):
        for x in range(size):
            t = (x + y) / denom
            r = int(c1[0] + (c2[0] - c1[0]) * t)
            g = int(c1[1] + (c2[1] - c1[1]) * t)
            b = int(c1[2] + (c2[2] - c1[2]) * t)
            px[x, y] = (r, g, b, 255)

    mask = Image.new('L', (size, size), 0)
    md = ImageDraw.Draw(mask)
    radius = int(round(size * 16 / 64))
    md.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)

    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    img.paste(grad, (0, 0), mask)

    d = ImageDraw.Draw(img)
    f = load_font(int(round(size * 28 / 64)))
    text = 'WT'
    bbox = d.textbbox((0, 0), text, font=f)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    tx = (size - tw) / 2 - bbox[0]
    ty = (size - th) / 2 - bbox[1]
    d.text((tx, ty), text, font=f, fill=(255, 255, 255, 255))
    return img


def main():
    base = render_icon(256)
    base.save(OUT, format='ICO', sizes=[(16, 16), (32, 32), (48, 48)])
    print('已生成', OUT, os.path.getsize(OUT), 'bytes')


if __name__ == '__main__':
    main()
