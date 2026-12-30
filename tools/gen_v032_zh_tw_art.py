#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v0.3.2 — 繁體中文(zh-TW) 풀블리드 메뉴/커맨드 버튼 아트 전용 생성기.

기존 v0.2.9 `gen_button_art.py`(ko/en/ja 3종)와 동일한 규격(4× 슈퍼샘플링 → 2× WebP,
둥근 획 외곽선·세로 그라데이션·드롭섀도, -webkit-text-stroke 미사용)으로
**zh-TW 폴더만** 새로 굽는다. 기존 ko/en/ja 자산(src/assets/ui/{ko,en,ja})은 건드리지 않는다.

폰트: Noto Serif TC Regular(OFL) — `--font` 로 경로 지정(기본: 저장소 밖 작업 폴더).
사용: python3 tools/gen_v032_zh_tw_art.py [--font /path/NotoSerifTC-Regular.otf]
"""
import os, sys, argparse
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'src', 'assets')
OUT = os.path.join(ASSETS, 'ui', 'zh-TW')
DEFAULT_FONT = '/workspace/work/vellanore_zh_tw/fonts/NotoSerifTC-Regular.otf'
FONT = DEFAULT_FONT


def crop_cover(im, box, size):
    x0, y0, x1, y1 = box
    x0 = max(0, min(im.width - 2, x0)); y0 = max(0, min(im.height - 2, y0))
    x1 = max(x0 + 2, min(im.width, x1)); y1 = max(y0 + 2, min(im.height, y1))
    reg = im.crop((x0, y0, x1, y1)).convert('RGB')
    tw, th = size
    sr, tr = reg.width / reg.height, tw / th
    if sr > tr:
        nw = int(reg.height * tr); cx = (reg.width - nw) // 2
        reg = reg.crop((cx, 0, cx + nw, reg.height))
    else:
        nh = int(reg.width / tr); cy = (reg.height - nh) // 2
        reg = reg.crop((0, cy, reg.width, cy + nh))
    return reg.resize(size, Image.LANCZOS)


def bake_bg(im, scrim=0.78, veil=0.14):
    w, h = im.size
    im = ImageEnhance.Contrast(im).enhance(1.06)
    im = ImageEnhance.Color(im).enhance(1.05)
    veil_layer = Image.new('RGBA', (w, h), (8, 14, 28, int(255 * veil)))
    im = Image.alpha_composite(im.convert('RGBA'), veil_layer)
    vig = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(vig)
    d.ellipse([int(w * 0.04), int(h * 0.04), int(w * 0.96), int(h * 1.0)], fill=(6, 10, 20, 112))
    vig = vig.filter(ImageFilter.GaussianBlur(radius=int(h * 0.11)))
    im = Image.alpha_composite(im, vig)
    sc = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    px = sc.load()
    for y in range(h):
        t = max(0.0, (y - h * 0.26) / (h * 0.74))
        a = int(255 * scrim * (t ** 1.3))
        for x in range(w):
            px[x, y] = (5, 9, 18, a)
    return Image.alpha_composite(im, sc)


def fit_font(draw, text, max_w, max_size, min_size=40):
    size = max_size
    while size > min_size:
        f = ImageFont.truetype(FONT, size)
        l, t, r, b = draw.textbbox((0, 0), text, font=f, stroke_width=0)
        if (r - l) <= max_w:
            return f, (r - l), (b - t), l, t
        size -= 6
    f = ImageFont.truetype(FONT, min_size)
    l, t, r, b = draw.textbbox((0, 0), text, font=f)
    return f, (r - l), (b - t), l, t


def bake_label(img, text, max_w_ratio=0.84, max_size=150, y_ratio=0.53, embolden=True):
    """텍스트를 그림자→짙은 둥근 외곽선→세로 그라데이션 채움 순으로 이미지에 직접 굽는다."""
    w, h = img.size
    base = img.convert('RGBA')
    d0 = ImageDraw.Draw(base)
    font, tw, th, l0, t0 = fit_font(d0, text, w * max_w_ratio, max_size)
    x = (w - tw) / 2 - l0
    y = (h * y_ratio) - th / 2 - t0
    stroke = max(8, int(font.size * 0.105))

    sh = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ds = ImageDraw.Draw(sh)
    ds.text((x, y + max(4, int(font.size * 0.06))), text, font=font, fill=(0, 0, 0, 205), stroke_width=stroke, stroke_fill=(0, 0, 0, 205))
    sh = sh.filter(ImageFilter.GaussianBlur(radius=max(3, int(font.size * 0.045))))
    base = Image.alpha_composite(base, sh)

    ol = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    do = ImageDraw.Draw(ol)
    do.text((x, y), text, font=font, fill=(20, 13, 6, 250), stroke_width=stroke, stroke_fill=(20, 13, 6, 250))
    base = Image.alpha_composite(base, ol)

    mask = Image.new('L', (w, h), 0)
    dm = ImageDraw.Draw(mask)
    dm.text((x, y), text, font=font, fill=255, stroke_width=max(1, stroke // 8) if embolden else 0, stroke_fill=255)
    grad = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    y0 = int(y + t0); y1 = int(y + t0 + th)
    gp = grad.load()
    top = (255, 252, 240); mid = (255, 234, 176); bot = (242, 196, 96)
    for yy in range(h):
        t = 0.0 if yy <= y0 else (1.0 if yy >= y1 else (yy - y0) / max(1, (y1 - y0)))
        if t < 0.5:
            u = t / 0.5; c = tuple(int(top[i] + (mid[i] - top[i]) * u) for i in range(3))
        else:
            u = (t - 0.5) / 0.5; c = tuple(int(mid[i] + (bot[i] - mid[i]) * u) for i in range(3))
        for xx in range(w):
            gp[xx, yy] = c + (255,)
    fill = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    fill.paste(grad, (0, 0), mask)
    base = Image.alpha_composite(base, fill)

    hl = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    dh = ImageDraw.Draw(hl)
    dh.text((x, y - max(1, stroke // 10)), text, font=font, fill=(255, 255, 255, 70), stroke_width=0)
    base = Image.alpha_composite(base, hl)
    return base


SPECS = [
    # name, source, crop box, logical size, scrim, veil, text key, max font, y_ratio  (gen_button_art.py와 동일)
    ('cmd_move',   'bg/bg_wheatfield.webp',      (0, 110, 960, 379),  (200, 56), 0.80, 0.12, '이동',      142, 0.52),
    ('cmd_undo',   'bg/bg_forest_path.webp',     (0, 130, 960, 399),  (200, 56), 0.80, 0.14, '되돌리기',   132, 0.52),
    ('cmd_attack', 'title.webp',                 (140, 322, 1100, 591), (200, 56), 0.80, 0.10, '공격',      142, 0.52),
    ('cmd_skill',  'bg/bg_shrine.webp',          (0, 92, 960, 361),   (200, 56), 0.78, 0.10, '스킬',      142, 0.52),
    ('cmd_item',   'bg/bg_village_morning.webp', (0, 150, 960, 419),  (200, 56), 0.80, 0.12, '도구',      142, 0.52),
    ('cmd_wait',   'bg/bg_hall.webp',            (0, 110, 960, 379),  (200, 56), 0.80, 0.14, '대기',      142, 0.52),
    ('title_new',      'bg/bg_meadow.webp',       (0, 150, 960, 467),  (218, 72), 0.72, 0.10, '새로 시작', 150, 0.53),
    ('title_continue', 'bg/bg_village_gate.webp', (0, 150, 960, 467),  (218, 72), 0.72, 0.12, '이어하기',  150, 0.53),
    ('title_settings', 'map.webp',                (0, 60, 1280, 483),  (218, 72), 0.78, 0.20, '설정',      150, 0.53),
]

# 繁體中文(台灣) 라벨
ZH_TW = {
    '이동': '移動', '되돌리기': '取消移動', '공격': '攻擊', '스킬': '技能', '도구': '道具', '대기': '待機',
    '새로 시작': '新遊戲', '이어하기': '繼續遊戲', '설정': '設定'
}


def main():
    global FONT
    ap = argparse.ArgumentParser()
    ap.add_argument('--font', default=DEFAULT_FONT)
    a = ap.parse_args()
    FONT = a.font
    if not os.path.exists(FONT):
        print('[ERROR] font not found:', FONT); sys.exit(1)
    os.makedirs(OUT, exist_ok=True)
    for name, src, box, logical, scrim, veil, key, max_font, y_ratio in SPECS:
        lw, lh = logical
        RW, RH = lw * 4, lh * 4
        FW, FH = lw * 2, lh * 2
        src_im = Image.open(os.path.join(ASSETS, src))
        bg = crop_cover(src_im, box, (RW, RH))
        bg = bake_bg(bg, scrim=scrim, veil=veil)
        text = ZH_TW[key]
        img = bake_label(bg.copy(), text, max_w_ratio=0.86, max_size=max_font, y_ratio=y_ratio)
        img = img.convert('RGB').resize((FW, FH), Image.LANCZOS)
        out = os.path.join(OUT, name + '.webp')
        img.save(out, 'WEBP', quality=90, method=6)
        print(name, (FW, FH), text, 'ok')
    print('done ->', OUT)


if __name__ == '__main__':
    main()
