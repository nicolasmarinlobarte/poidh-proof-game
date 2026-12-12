#!/usr/bin/env python3
"""Draw the PROOF! Open Graph card (1200x630), supersampled 2x.

Run with:
  PYTHONPATH=<pillow> python3 tools/make_og.py
DejaVu fonts only. Original vector artwork, no external images.
"""

from PIL import Image, ImageDraw, ImageFilter, ImageFont

S = 2  # supersample factor
W, H = 1200 * S, 630 * S

INK = (11, 11, 12, 255)
PAPER = (242, 238, 227, 255)
PAPER_DIM = (169, 162, 148, 255)
ACID = (232, 255, 60, 255)
RED = (255, 64, 48, 255)

FONT_DIR = "/usr/share/fonts/truetype/dejavu/"
F_BOLD = FONT_DIR + "DejaVuSans-Bold.ttf"
F_MONO = FONT_DIR + "DejaVuSansMono.ttf"
F_MONO_B = FONT_DIR + "DejaVuSansMono-Bold.ttf"


def font(path, size):
    return ImageFont.truetype(path, size)


def tracked(draw, xy, text, fnt, fill, tracking=0):
    x, y = xy
    for ch in text:
        draw.text((x, y), ch, font=fnt, fill=fill, anchor="ls")
        x += draw.textlength(ch, font=fnt) + tracking
    return x


def tracked_width(draw, text, fnt, tracking=0):
    width = 0
    for ch in text:
        width += draw.textlength(ch, font=fnt) + tracking
    return width - tracking if text else 0


def rounded(draw, box, radius, fill=None, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def card_shadow(base, card, center, angle):
    rotated = card.rotate(angle, resample=Image.BICUBIC, expand=True)
    alpha = rotated.getchannel("A")
    shadow = Image.new("RGBA", rotated.size, (0, 0, 0, 0))
    black = Image.new("RGBA", rotated.size, (0, 0, 0, 255))
    shadow = Image.composite(black, shadow, alpha.point(lambda a: int(a * 0.55)))
    shadow = shadow.filter(ImageFilter.GaussianBlur(14))
    base.alpha_composite(shadow, (center[0] - rotated.width // 2 + 16, center[1] - rotated.height // 2 + 20))
    base.alpha_composite(rotated, (center[0] - rotated.width // 2, center[1] - rotated.height // 2))


def make_scene(size):
    """A dusk rooftop photo with a sitting cat, drawn from shapes."""
    w = h = size
    scene = Image.new("RGBA", (w, h), (0, 0, 0, 255))
    d = ImageDraw.Draw(scene)

    # sky gradient, warm dusk
    top = (246, 168, 96)
    bottom = (94, 45, 48)
    for y in range(h):
        t = y / max(1, h - 1)
        t = t ** 0.9
        col = (
            int(top[0] + (bottom[0] - top[0]) * t),
            int(top[1] + (bottom[1] - top[1]) * t),
            int(top[2] + (bottom[2] - top[2]) * t),
            255,
        )
        d.line([(0, y), (w, y)], fill=col)

    # sun and haze
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    cx, cy, r = w * 0.68, h * 0.27, w * 0.13
    gd.ellipse([cx - r * 2.4, cy - r * 2.4, cx + r * 2.4, cy + r * 2.4], fill=(255, 236, 186, 48))
    glow = glow.filter(ImageFilter.GaussianBlur(w * 0.05))
    scene.alpha_composite(glow)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 244, 209, 235))

    # tiny stars in the upper sky
    for sx, sy, rr in [(0.16, 0.12, 1.6), (0.32, 0.2, 1.2), (0.47, 0.1, 1.8), (0.83, 0.14, 1.3), (0.58, 0.17, 1.0)]:
        d.ellipse([w * sx - rr, h * sy - rr, w * sx + rr, h * sy + rr], fill=(255, 246, 220, 180))

    # halftone dots in the sky
    for yy in range(int(h * 0.03), int(h * 0.66), 11):
        for xx in range(6, w, 11):
            if (xx // 11 + yy // 11) % 2 == 0:
                d.ellipse([xx, yy, xx + 1.7, yy + 1.7], fill=(255, 255, 255, 24))

    # distant buildings
    skyline = (30, 22, 30, 220)
    d.polygon([(0, h * 0.72), (w * 0.12, h * 0.66), (w * 0.22, h * 0.7), (w * 0.37, h * 0.62), (w * 0.5, h * 0.69), (w * 0.67, h * 0.63), (w * 0.82, h * 0.7), (w, h * 0.66), (w, h), (0, h)], fill=skyline)

    # foreground rooftop
    roof = (17, 13, 16, 255)
    d.polygon([(0, h * 0.82), (w * 0.3, h * 0.78), (w * 0.55, h * 0.8), (w * 0.8, h * 0.76), (w, h * 0.79), (w, h), (0, h)], fill=roof)
    d.rectangle([0, h * 0.915, w, h], fill=(9, 8, 10, 255))
    d.line([(0, h * 0.915), (w, h * 0.915)], fill=(255, 255, 255, 30), width=2)

    # chimney / antenna
    d.rectangle([w * 0.78, h * 0.58, w * 0.88, h * 0.77], fill=(23, 18, 21, 255))
    d.line([(w * 0.83, h * 0.58), (w * 0.83, h * 0.4)], fill=(18, 14, 17, 255), width=3)
    d.line([(w * 0.79, h * 0.44), (w * 0.87, h * 0.44)], fill=(18, 14, 17, 255), width=2)

    # cat silhouette, sitting, facing right
    cat = (9, 8, 9, 255)
    cx = w * 0.46
    base = h * 0.9
    body_w, body_h = w * 0.18, h * 0.2
    d.ellipse([cx - body_w, base - body_h, cx + body_w * 0.75, base], fill=cat)
    head_r = w * 0.075
    hx, hy = cx + w * 0.035, base - body_h - head_r * 0.55
    d.ellipse([hx - head_r, hy - head_r, hx + head_r, hy + head_r], fill=cat)
    d.polygon([(hx - head_r * 0.9, hy - head_r * 0.55), (hx - head_r * 1.15, hy - head_r * 1.65), (hx - head_r * 0.15, hy - head_r * 0.95)], fill=cat)
    d.polygon([(hx + head_r * 0.9, hy - head_r * 0.55), (hx + head_r * 1.15, hy - head_r * 1.65), (hx + head_r * 0.15, hy - head_r * 0.95)], fill=cat)
    # tail
    d.arc([cx + body_w * 0.1, base - body_h * 0.95, cx + body_w * 2.0, base + body_h * 0.2], 250, 20, fill=cat, width=int(w * 0.034))
    # eye
    d.ellipse([hx + head_r * 0.3, hy - head_r * 0.1, hx + head_r * 0.47, hy + head_r * 0.07], fill=(232, 255, 60, 255))

    # photo grain / vignette
    vign = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    vd = ImageDraw.Draw(vign)
    for i in range(28):
        alpha = int(44 * (i / 27) ** 2)
        vd.rectangle([i * w / 80, i * h / 80, w - i * w / 80, h - i * h / 80], outline=(0, 0, 0, alpha), width=2)
    scene.alpha_composite(vign)
    return scene


def polaroid_card():
    cw, ch = 470, 616
    card = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    d = ImageDraw.Draw(card)
    d.rounded_rectangle([0, 0, cw - 1, ch - 1], radius=7, fill=PAPER)
    pad = 22
    photo = make_scene(cw - pad * 2)
    card.alpha_composite(photo, (pad, pad))
    d.rectangle([pad, pad, cw - pad - 1, cw - pad - 1], outline=(11, 11, 12, 60), width=2)

    mono_b = font(F_MONO_B, 24)
    mono = font(F_MONO, 20)
    # proof tag
    tag_text = "PROOF"
    tw = d.textlength(tag_text, font=mono_b)
    d.rectangle([pad + 10, pad + 10, pad + 24 + tw, pad + 44], fill=ACID)
    d.text((pad + 17, pad + 27), tag_text, font=mono_b, fill=INK, anchor="ls")

    # timestamp on photo
    d.text((cw - pad - 14, cw - pad - 14), "EXIF OK", font=mono_b, fill=(255, 255, 255, 215), anchor="rs")

    # captions
    d.text((pad + 2, cw + 30), "ROOFTOP CAT", font=mono_b, fill=(35, 31, 25, 255), anchor="ls")
    d.text((pad + 2, cw + 60), "3:04 AM · NO FILTER", font=mono, fill=(110, 101, 85, 255), anchor="ls")

    # verified stamp over the lower-left rooftop, kept inside the frame
    stamp = Image.new("RGBA", (250, 96), (0, 0, 0, 0))
    sd = ImageDraw.Draw(stamp)
    sf = font(F_BOLD, 36)
    sd.rectangle([2, 2, 247, 93], outline=RED, width=4)
    sd.rectangle([10, 10, 239, 85], outline=RED, width=2)
    sd.text((125, 50), "VERIFIED", font=sf, fill=RED, anchor="mm")
    stamp = stamp.rotate(-8, resample=Image.BICUBIC, expand=True)
    card.alpha_composite(stamp, (pad + 6, pad + (cw - pad * 2) - 150))
    return card


def fake_card():
    cw, ch = 360, 455
    card = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    d = ImageDraw.Draw(card)
    d.rounded_rectangle([0, 0, cw - 1, ch - 1], radius=7, fill=(27, 14, 17, 255))
    d.rounded_rectangle([3, 3, cw - 4, ch - 4], radius=6, outline=RED, width=4)
    pad = 17
    ps = cw - pad * 2

    # corrupted photo
    photo = Image.new("RGBA", (ps, ps), (20, 7, 10, 255))
    pd = ImageDraw.Draw(photo)
    for y in range(ps):
        t = y / ps
        pd.line([(0, y), (ps, y)], fill=(int(44 + 20 * t), int(9 + 5 * t), int(14 + 6 * t), 255))
    for i in range(10):
        yy = (i * 47 + 19) % ps
        pd.rectangle([0, yy, ps, yy + 3], fill=(255, 64, 48, 60) if i % 2 else (0, 224, 255, 36))
    # broken subject ghost: two offset cat-like shapes
    pd.ellipse([ps * 0.3, ps * 0.35, ps * 0.62, ps * 0.62], fill=(255, 64, 48, 55))
    pd.ellipse([ps * 0.42, ps * 0.31, ps * 0.74, ps * 0.58], fill=(0, 224, 255, 35))
    pd.polygon([(ps * 0.36, ps * 0.4), (ps * 0.33, ps * 0.22), (ps * 0.44, ps * 0.35)], fill=(255, 64, 48, 60))
    pd.polygon([(ps * 0.64, ps * 0.36), (ps * 0.7, ps * 0.2), (ps * 0.72, ps * 0.4)], fill=(0, 224, 255, 40))
    # glitch blocks
    pd.rectangle([ps * 0.1, ps * 0.68, ps * 0.55, ps * 0.74], fill=(255, 64, 48, 45))
    pd.rectangle([ps * 0.45, ps * 0.76, ps * 0.92, ps * 0.8], fill=(0, 224, 255, 30))
    card.alpha_composite(photo, (pad, pad))
    d.rectangle([pad, pad, cw - pad - 1, cw - pad - 1], outline=(255, 64, 48, 100), width=2)

    mono_b = font(F_MONO_B, 20)
    mono = font(F_MONO, 16)
    tw = d.textlength("AI FAKE", font=mono_b)
    d.rectangle([pad + 9, pad + 9, pad + 23 + tw, pad + 38], fill=RED)
    d.text((pad + 16, pad + 27), "AI FAKE", font=mono_b, fill=(24, 5, 8, 255), anchor="ls")
    d.text((cw - pad - 10, cw - pad - 12), "NO EXIF", font=mono_b, fill=(255, 145, 132, 200), anchor="rs")

    d.text((pad, cw + 26), "NO EXIF · GENERATED", font=mono_b, fill=(255, 180, 170, 235), anchor="ls")
    d.text((pad, cw + 52), "SIX FINGERS. WRONG SHADOW.", font=mono, fill=(190, 98, 90, 225), anchor="ls")
    return card


def gold_card():
    cw, ch = 350, 450
    card = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    d = ImageDraw.Draw(card)
    d.rounded_rectangle([0, 0, cw - 1, ch - 1], radius=7, fill=ACID)
    d.rounded_rectangle([2, 2, cw - 3, ch - 3], radius=6, outline=INK, width=2)
    pad = 16
    ps = cw - pad * 2
    d.rectangle([pad, pad, cw - pad - 1, pad + ps], fill=INK)
    cx, cy = cw / 2, pad + ps / 2
    for r, dashed in [(ps * 0.42, True), (ps * 0.3, True), (ps * 0.17, False)]:
        if dashed:
            # approximate dashed ring with arcs
            for a in range(0, 360, 24):
                d.arc([cx - r, cy - r, cx + r, cy + r], a, a + 12, fill=(232, 255, 60, 170), width=2)
        else:
            d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(232, 255, 60, 190), width=2)
    d.line([(cx - ps * 0.43, cy), (cx + ps * 0.43, cy)], fill=(232, 255, 60, 70), width=2)
    d.line([(cx, cy - ps * 0.4), (cx, cy + ps * 0.4)], fill=(232, 255, 60, 70), width=2)
    big = font(F_BOLD, int(ps * 0.22))
    d.text((cx, cy), "1584", font=big, fill=ACID, anchor="mm")
    mono_b = font(F_MONO_B, 18)
    d.text((cx, cy + ps * 0.24), "0.004 ETH", font=mono_b, fill=(232, 255, 60, 180), anchor="mm")
    tw = d.textlength("BOUNTY", font=mono_b)
    d.rectangle([pad + 9, pad + 9, pad + 21 + tw, pad + 35], fill=ACID)
    d.text((pad + 15, pad + 24), "BOUNTY", font=mono_b, fill=INK, anchor="ls")

    d.text((pad, cw + 24), "OPEN BOUNTY · 1584", font=mono_b, fill=INK, anchor="ls")
    d.text((pad, cw + 50), "0.004 ETH · +2 PICS", font=font(F_MONO, 16), fill=(45, 52, 0, 255), anchor="ls")
    # sparkles
    for sx, sy in [(0.15, 0.1), (0.9, 0.2), (0.82, 0.9), (0.1, 0.8)]:
        x, y = sx * cw, sy * ch
        d.line([(x - 6, y), (x + 6, y)], fill=(232, 255, 60, 220), width=2)
        d.line([(x, y - 6), (x, y + 6)], fill=(232, 255, 60, 220), width=2)
    return card


def make_background():
    base = Image.new("RGBA", (W, H), INK)

    # subtle vertical warmth
    grad = Image.new("RGBA", (1, H))
    gd = ImageDraw.Draw(grad)
    for y in range(H):
        t = y / (H - 1)
        col = (int(11 + 5 * (1 - t)), int(11 + 5 * (1 - t)), int(12 + 2 * (1 - t)), 255)
        gd.point((0, y), fill=col)
    base.alpha_composite(grad.resize((W, H)))

    # acid haze behind the art
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([W * 0.55, -H * 0.55, W * 1.12, H * 1.05], fill=(232, 255, 60, 30))
    gd.ellipse([-W * 0.2, H * 0.75, W * 0.55, H * 1.45], fill=(255, 64, 48, 16))
    glow = glow.filter(ImageFilter.GaussianBlur(130))
    base.alpha_composite(glow)

    # dot grid
    dots = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dd = ImageDraw.Draw(dots)
    for y in range(22, H, 40):
        for x in range(22, W, 40):
            dd.ellipse([x, y, x + 2, y + 2], fill=(242, 238, 227, 20))
    base.alpha_composite(dots)

    # giant ghost numeral
    ghost = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(ghost)
    gf = font(F_BOLD, 820)
    gd.text((W * 0.76, H * 0.6), "1584", font=gf, fill=(242, 238, 227, 13), anchor="mm")
    ghost = ghost.rotate(-7, resample=Image.BICUBIC, center=(W * 0.76, H * 0.6))
    base.alpha_composite(ghost)

    # film sprockets down both outer edges
    holes = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    hd = ImageDraw.Draw(holes)
    for y in range(26, H - 10, 74):
        hd.rounded_rectangle([16, y, 38, y + 38], radius=5, fill=(242, 238, 227, 22))
        hd.rounded_rectangle([W - 38, y, W - 16, y + 38], radius=5, fill=(242, 238, 227, 22))
    base.alpha_composite(holes)

    # thin frame + corner crop marks
    frame = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    fd = ImageDraw.Draw(frame)
    m = 64
    fd.rectangle([m, m, W - m, H - m], outline=(242, 238, 227, 38), width=2)
    for (x, y, dx, dy) in [(m, m, 1, 1), (W - m, m, -1, 1), (m, H - m, 1, -1), (W - m, H - m, -1, -1)]:
        fd.line([(x, y), (x + 46 * dx, y)], fill=(242, 238, 227, 90), width=3)
        fd.line([(x, y), (x, y + 46 * dy)], fill=(242, 238, 227, 90), width=3)
    # a registration line between the columns
    fd.line([(W * 0.535, m + 70), (W * 0.535, H - m - 70)], fill=(242, 238, 227, 26), width=2)
    base.alpha_composite(frame)

    # film grain
    noise = Image.effect_noise((W, H), 22).convert("L")
    noise = noise.point(lambda v: int(v * 0.08))
    grain = Image.new("RGBA", (W, H), (255, 255, 255, 0))
    grain.putalpha(noise)
    base.alpha_composite(grain)

    return base


def main():
    base = make_background()
    d = ImageDraw.Draw(base)

    # --- left column: poster typography (all values are final px, scaled by S) ---
    x = 56 * S
    kicker_top = 32 * S
    kicker_h = 32 * S
    kicker_font = font(F_MONO_B, 14 * S)
    kicker_tracking = 0.7 * S
    ktext = "A POIDH BOUNTY ARCADE · #1584"
    kw = tracked_width(d, ktext, kicker_font, kicker_tracking)
    d.rectangle([x, kicker_top, x + kw + 28 * S, kicker_top + kicker_h], fill=(11, 11, 12, 240), outline=(232, 255, 60, 160), width=2)
    d.ellipse([x + 9 * S, kicker_top + 12 * S, x + 14 * S, kicker_top + 17 * S], fill=ACID)
    tracked(d, (x + 19 * S, kicker_top + 21 * S), ktext, kicker_font, ACID, kicker_tracking)

    # stamp at the top right of the text column
    stamp = Image.new("RGBA", (118 * S, 72 * S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(stamp)
    sf = font(F_MONO_B, 12 * S)
    sd.rectangle([2, 2, 118 * S - 3, 72 * S - 3], outline=RED, width=2 * S)
    sd.text((59 * S, 30 * S), "NO PROOF", font=sf, fill=RED, anchor="mm")
    sd.text((59 * S, 50 * S), "NO PAY", font=sf, fill=RED, anchor="mm")
    stamp = stamp.rotate(6, resample=Image.BICUBIC, expand=True)
    base.alpha_composite(stamp, (462 * S, 34 * S))

    # headline: 88px final, fitted to the 544px column
    head_size = 88 * S
    head_font = font(F_BOLD, head_size)
    head_tracking = -2.4 * S
    while tracked_width(d, "IT DIDN'T", head_font, head_tracking) > 544 * S:
        head_size -= 2 * S
        head_font = font(F_BOLD, head_size)
        head_tracking = -2.4 * S
    lines = [("PICS OR", PAPER, 146), ("IT DIDN'T", PAPER, 224), ("HAPPEN.", ACID, 302)]
    for text, fill, baseline in lines:
        tracked(d, (x, baseline * S), text, head_font, fill, head_tracking)

    body_font = font(F_MONO, 18.5 * S)
    d.text((x, 346 * S), "Catch the real proof.", font=body_font, fill=(242, 238, 227, 235), anchor="ls")
    d.text((x, 377 * S), "Tap out the AI fakes.", font=body_font, fill=(242, 238, 227, 235), anchor="ls")

    d.rectangle([x, 405 * S, x + 544 * S, 406 * S], fill=(242, 238, 227, 55))
    mono_b = font(F_MONO_B, 14 * S)
    tracked(d, (x, 435 * S), "30 PICS · 90 SECONDS · 3 STRIKES", mono_b, ACID, 0.8 * S)

    tick_y = 478 * S
    d.text((x, tick_y), "OPEN BOUNTY #1584", font=font(F_MONO_B, 14 * S), fill=PAPER, anchor="ls")
    d.text((x + 264 * S, tick_y), "0.004 ETH", font=font(F_MONO_B, 17 * S), fill=ACID, anchor="ls")
    d.text((x + 390 * S, tick_y), "↗", font=font(F_MONO_B, 17 * S), fill=PAPER_DIM, anchor="ls")
    d.rectangle([x, tick_y + 16 * S, x + 544 * S, tick_y + 17 * S], fill=(242, 238, 227, 38))

    d.text((x, 572 * S), "poidh.xyz/base/bounty/1584", font=font(F_MONO, 14 * S), fill=(232, 255, 60, 225), anchor="ls")
    d.text((W - 56 * S, 572 * S), "PLAY FREE IN YOUR BROWSER", font=font(F_MONO_B, 11 * S), fill=(169, 162, 148, 215), anchor="rs")

    # --- right column: viewfinder + evidence pile ---
    left, right = 620 * S, 1120 * S
    topv, botv = 78 * S, 562 * S
    arm = 31 * S
    vf = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    vd = ImageDraw.Draw(vf)
    for (px, py, dx, dy) in [(left, topv, 1, 1), (right, topv, -1, 1), (left, botv, 1, -1), (right, botv, -1, -1)]:
        vd.line([(px, py), (px + arm * dx, py)], fill=(232, 255, 60, 140), width=3)
        vd.line([(px, py), (px, py + arm * dy)], fill=(232, 255, 60, 140), width=3)
    vd.ellipse([left + 4 * S, topv + 38 * S, left + 10 * S, topv + 44 * S], fill=(255, 64, 48, 220))
    vd.text((left + 16 * S, topv + 44 * S), "PROOF CAM 01", font=font(F_MONO_B, 10 * S), fill=(242, 238, 227, 150), anchor="ls")
    vd.text((right - 4 * S, topv + 44 * S), "FEED LIVE", font=font(F_MONO_B, 10 * S), fill=(242, 238, 227, 120), anchor="rs")
    base.alpha_composite(vf)

    card_shadow(base, fake_card(), (975 * S, 238 * S), -10)
    card_shadow(base, gold_card(), (1008 * S, 436 * S), 9)
    card_shadow(base, polaroid_card(), (800 * S, 336 * S), -4)

    out = base.convert("RGB").resize((1200, 630), Image.LANCZOS)
    out.save("og.png", optimize=True)
    print("wrote og.png", out.size)


if __name__ == "__main__":
    main()
