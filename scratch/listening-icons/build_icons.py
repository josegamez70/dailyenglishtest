"""Pixel listening-icon studies. Does not replace the app icon."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent
W = 32

INK = (28, 20, 16, 255)
CREAM = (246, 241, 230, 255)
PAGE = (230, 214, 190, 255)
RED = (208, 48, 32, 255)
DARK_RED = (142, 24, 16, 255)
WHITE = (255, 255, 255, 255)
WARM = (120, 96, 74, 255)
LINE = (176, 156, 132, 255)

PAL = {
    '.': None,
    'k': INK,
    'c': CREAM,
    'p': PAGE,
    'r': RED,
    'd': DARK_RED,
    'w': WHITE,
    'm': WARM,
    'l': LINE,
}


def blank():
    return [['.' for _ in range(W)] for _ in range(W)]


def put(grid, x, y, ch):
    if 0 <= x < W and 0 <= y < W and ch != '.':
        grid[y][x] = ch


def rect(grid, x, y, w, h, ch):
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            put(grid, xx, yy, ch)


def disc(grid, cx, cy, r, ch):
    rr = r * r
    for y in range(W):
        for x in range(W):
            if (x - cx) ** 2 + (y - cy) ** 2 <= rr:
                put(grid, x, y, ch)


def ring(grid, cx, cy, r_out, r_in, ch):
    for y in range(W):
        for x in range(W):
            d = (x - cx) ** 2 + (y - cy) ** 2
            if r_in * r_in < d <= r_out * r_out:
                put(grid, x, y, ch)


def to_image(grid):
    image = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    px = image.load()
    for y in range(W):
        for x in range(W):
            color = PAL[grid[y][x]]
            if color:
                px[x, y] = color
    return image


def headphones():
    """Front view: a curved band and two tall cushions, with a wide gap."""
    g = blank()
    rect(g, 11, 1, 10, 3, 'k')
    rect(g, 12, 2, 8, 1, 'c')
    rect(g, 8, 3, 4, 3, 'k')
    rect(g, 9, 4, 2, 1, 'c')
    rect(g, 20, 3, 4, 3, 'k')
    rect(g, 21, 4, 2, 1, 'c')
    rect(g, 6, 5, 3, 7, 'k')
    rect(g, 7, 6, 1, 5, 'c')
    rect(g, 23, 5, 3, 7, 'k')
    rect(g, 24, 6, 1, 5, 'c')
    for x in (2, 20):
        rect(g, x, 11, 10, 18, 'k')
        rect(g, x + 1, 12, 8, 16, 'r')
        rect(g, x + 2, 13, 6, 14, 'c')
        rect(g, x + 2, 13, 6, 2, 'w')
        rect(g, x + 3, 18, 4, 2, 'k')
        rect(g, x + 3, 22, 4, 2, 'p')
    return g


def ear():
    """A cream ear with three sound marks beside it."""
    g = blank()
    disc(g, 12, 16, 11, 'k')
    disc(g, 12, 16, 9, 'c')
    disc(g, 13, 16, 5, 'p')
    disc(g, 14, 16, 3, 'r')
    disc(g, 14, 16, 1, 'k')
    # lobe
    disc(g, 12, 24, 4, 'k')
    disc(g, 12, 24, 3, 'c')
    # waves
    for ox, h in ((23, 8), (26, 12), (29, 16)):
        for y in range(16 - h // 2, 16 + h // 2):
            put(g, ox, y, 'r')
            put(g, ox + 1, y, 'd')
    return g


def speaker():
    """A square cabinet, a round cone, and three sound marks."""
    g = blank()
    rect(g, 1, 6, 16, 20, 'k')
    rect(g, 2, 7, 14, 18, 'c')
    disc(g, 9, 16, 7, 'k')
    disc(g, 9, 16, 5, 'r')
    disc(g, 9, 16, 2, 'c')
    for ox, h in ((20, 6), (23, 12), (27, 18)):
        for y in range(16 - h // 2, 16 + h // 2):
            put(g, ox, y, 'd')
            put(g, ox + 1, y, 'r')
    return g


def play():
    """A cream play key and three sound marks."""
    g = blank()
    rect(g, 1, 6, 16, 20, 'k')
    rect(g, 2, 7, 14, 18, 'c')
    rect(g, 2, 7, 14, 3, 'p')
    # triangle
    for i, width in enumerate(range(2, 12, 2)):
        y = 11 + i
        rect(g, 6, y, width // 2 + 1, 1, 'r')
        rect(g, 6, 21 - i, width // 2 + 1, 1, 'r')
    rect(g, 6, 16, 6, 1, 'd')
    for ox, h in ((20, 6), (23, 10), (26, 14)):
        for y in range(16 - h // 2, 16 + h // 2):
            put(g, ox, y, 'k')
            put(g, ox + 1, y, 'r')
    return g


def cassette():
    """A tape: two reels, a window, and a red label."""
    g = blank()
    rect(g, 2, 6, 28, 20, 'k')
    rect(g, 3, 7, 26, 18, 'c')
    rect(g, 3, 7, 26, 4, 'r')
    rect(g, 5, 8, 8, 2, 'w')
    rect(g, 19, 8, 8, 2, 'w')
    rect(g, 6, 13, 20, 8, 'k')
    rect(g, 7, 14, 18, 6, 'p')
    disc(g, 11, 17, 3, 'k')
    disc(g, 11, 17, 2, 'c')
    put(g, 11, 17, 'r')
    disc(g, 21, 17, 3, 'k')
    disc(g, 21, 17, 2, 'c')
    put(g, 21, 17, 'r')
    rect(g, 14, 16, 4, 2, 'k')
    rect(g, 8, 23, 16, 2, 'm')
    return g


def radio():
    """A small radio: antenna, dial, and a speaker grille."""
    g = blank()
    # antenna
    for i in range(8):
        put(g, 8 + i, 8 - i, 'k')
        put(g, 9 + i, 8 - i, 'k')
    rect(g, 4, 9, 24, 18, 'k')
    rect(g, 5, 10, 22, 16, 'c')
    rect(g, 5, 10, 22, 4, 'r')
    rect(g, 7, 11, 10, 2, 'w')
    disc(g, 23, 12, 2, 'k')
    disc(g, 23, 12, 1, 'c')
    rect(g, 8, 16, 16, 8, 'k')
    rect(g, 9, 17, 14, 6, 'p')
    for y in (18, 21):
        for x in range(10, 22, 3):
            put(g, x, y, 'k')
    rect(g, 6, 25, 4, 2, 'm')
    rect(g, 22, 25, 4, 2, 'm')
    return g


OPTIONS = [
    ('01-over-ear', 'Over-ear headphones', headphones),
    ('02-ear-waves', 'Ear and sound waves', ear),
    ('03-speaker', 'Speaker and waves', speaker),
    ('04-play', 'Play button and waves', play),
    ('05-cassette', 'Cassette tape', cassette),
    ('06-radio', 'Radio', radio),
]


def svg_for(grid):
    rects = []
    for y in range(W):
        x = 0
        while x < W:
            color = PAL[grid[y][x]]
            if not color:
                x += 1
                continue
            start = x
            x += 1
            while x < W and PAL[grid[y][x]] == color:
                x += 1
            rects.append(
                f'<rect x="{start}" y="{y}" width="{x - start}" height="1" fill="#{color[0]:02x}{color[1]:02x}{color[2]:02x}"/>'
            )
    body = '\n  '.join(rects)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" shape-rendering="crispEdges">\n  {body}\n</svg>\n'
    )


def card(icon, scale, background):
    size = 32 * scale
    pad = 10 * scale
    canvas = Image.new('RGBA', (size + pad * 2, size + pad * 2), background + (255,))
    drawn = icon.resize((size, size), Image.NEAREST)
    canvas.alpha_composite(drawn, (pad, pad))
    return canvas


def comparison(icons):
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 26)
    small = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 18)
    dark = (30, 41, 59)
    blue = (29, 78, 216)
    width = 1000
    head = 128
    row_h = 148
    height = head + row_h * len(icons) + 20
    sheet = Image.new('RGB', (width, height), (244, 241, 234))
    draw = ImageDraw.Draw(sheet)
    draw.text((24, 14), 'Listening icon options', font=font, fill=(28, 20, 16))
    draw.text((24, 48), 'Real 32 px, then 64 px.', font=small, fill=(90, 70, 54))
    draw.text((24, 72), 'Dark card, then blue card.', font=small, fill=(90, 70, 54))
    columns = [(400, '32 dark'), (490, '32 blue'), (600, '64 dark'), (800, '64 blue')]
    for x, label in columns:
        draw.text((x, 100), label, font=small, fill=(90, 70, 54))
    y = head
    for number, name, icon in icons:
        label = name if number == 'Current' else f'{number}  {name}'
        draw.text((24, y + 58), label, font=font, fill=(28, 20, 16))
        placements = [
            (card(icon, 1, dark), 400),
            (card(icon, 1, blue), 490),
            (card(icon, 2, dark), 600),
            (card(icon, 2, blue), 800),
        ]
        for image, x in placements:
            sheet.paste(image, (x, y + (row_h - image.height) // 2))
        y += row_h
    return sheet


def main():
    current = Image.open(OUT.parent.parent / 'public/icons/practice_listening.png').convert('RGBA')
    # The merged icon lives in this repo. Copy it as the reference source.
    current.save(OUT / '00-current.png')
    rows = [( 'Current', 'Current headphones', current)]
    for slug, name, builder in OPTIONS:
        grid = builder()
        image = to_image(grid)
        image.save(OUT / f'{slug}.png')
        (OUT / f'{slug}.svg').write_text(svg_for(grid))
        rows.append((slug.split('-')[0].lstrip('0') or slug[:2], name, image))
    # Number the new ones 1-6. Current stays "Current".
    numbered = [('Current', 'Current', current)]
    for index, (_slug, name, _builder) in enumerate(OPTIONS, start=1):
        numbered.append((str(index), name, Image.open(OUT / f'{OPTIONS[index - 1][0]}.png').convert('RGBA')))
    sheet = comparison(numbered)
    dest = Path('/opt/cursor/artifacts/listening-icon-options.png')
    dest.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(dest)
    print(dest, sheet.size)


if __name__ == '__main__':
    main()
