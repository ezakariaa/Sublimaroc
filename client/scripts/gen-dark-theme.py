"""Génère client/src/styles/theme-dark.css : versions sombres des fonds clairs.
Usage : python client/scripts/gen-dark-theme.py client/src/styles"""
import colorsys, glob, os, re, sys

STYLES = sys.argv[1]
SKIP_FILES = {'theme.css', 'theme-dark.css'}
SKIP_SEL = re.compile(r'price-tag|\.pt-|\.hs-|text-bg-light|theme-toggle|\.hero\b|hero-|price-stamp|\.ps-|price-ribbon|whatsapp|role-badge')

HEX = re.compile(r'#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b')
RGBA = re.compile(r'rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)')
WHITE = re.compile(r'(?<![-\w])white(?![-\w])')


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def dark_of(r, g, b):
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    if s < 0.25 or l > 0.985:
        # neutre : blanc -> surface, gris clair -> surface plus claire
        t = min(1.0, max(0.0, (1 - l) / 0.15))
        return lerp((23, 27, 49), (44, 50, 83), t)
    if l >= 0.85:
        nl, ns = 0.15, 0.42
    else:
        nl, ns = 0.22, 0.5
    rr, gg, bb = colorsys.hls_to_rgb(h, nl, ns)
    return (round(rr * 255), round(gg * 255), round(bb * 255))


def text_of(r, g, b):
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    rr, gg, bb = colorsys.hls_to_rgb(h, 0.74, min(1.0, max(s, 0.55)))
    return (round(rr * 255), round(gg * 255), round(bb * 255))


def border_of(r, g, b):
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    rr, gg, bb = colorsys.hls_to_rgb(h, 0.3, 0.4)
    return (round(rr * 255), round(gg * 255), round(bb * 255))


def convert_with(value, test, mapper):
    changed = False

    def hexrep(m):
        nonlocal changed
        hx = m.group(1)
        if len(hx) in (3, 4):
            hx = ''.join(c * 2 for c in hx)
        r, g, b = (int(hx[i:i + 2], 16) for i in (0, 2, 4))
        a = int(hx[6:8], 16) / 255 if len(hx) == 8 else 1.0
        if not test(r, g, b, a):
            return m.group(0)
        changed = True
        return fmt(mapper(r, g, b), a)

    def rgbarep(m):
        nonlocal changed
        r, g, b = (int(m.group(i)) for i in (1, 2, 3))
        a = float(m.group(4)) if m.group(4) else 1.0
        if not test(r, g, b, a):
            return m.group(0)
        changed = True
        return fmt(mapper(r, g, b), a)

    v = HEX.sub(hexrep, value)
    v = RGBA.sub(rgbarep, v)
    return v, changed


def dark_saturated(r, g, b, a=1.0):
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    return l < 0.42 and s >= 0.3


def pastel(r, g, b, a=1.0):
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    return l >= 0.75 and s >= 0.25 and a >= 0.5


def is_light(r, g, b, a=1.0):
    l = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)[1]
    return l >= 0.7 and a >= 0.5


def fmt(rgb, a=None):
    if a is None or a >= 1:
        return '#%02x%02x%02x' % rgb
    return 'rgba(%d, %d, %d, %s)' % (*rgb, ('%g' % a))


def convert(value):
    changed = False

    def hexrep(m):
        nonlocal changed
        hx = m.group(1)
        if len(hx) in (3, 4):
            hx = ''.join(c * 2 for c in hx)
        r, g, b = (int(hx[i:i + 2], 16) for i in (0, 2, 4))
        a = int(hx[6:8], 16) / 255 if len(hx) == 8 else 1.0
        if not is_light(r, g, b, a):
            return m.group(0)
        changed = True
        return fmt(dark_of(r, g, b), a)

    def rgbarep(m):
        nonlocal changed
        r, g, b = (int(m.group(i)) for i in (1, 2, 3))
        a = float(m.group(4)) if m.group(4) else 1.0
        if not is_light(r, g, b, a):
            return m.group(0)
        changed = True
        return fmt(dark_of(r, g, b), a)

    def whiterep(m):
        nonlocal changed
        changed = True
        return '#171b31'

    v = HEX.sub(hexrep, value)
    v = RGBA.sub(rgbarep, v)
    v = WHITE.sub(whiterep, v)
    return v, changed


def strip_comments(s):
    return re.sub(r'/\*.*?\*/', '', s, flags=re.S)


def parse(s, i=0):
    """Renvoie une liste de (prelude, body|children) jusqu'à '}' ou fin."""
    items = []
    buf = ''
    while i < len(s):
        c = s[i]
        if c == '{':
            prelude = buf.strip()
            buf = ''
            if prelude.startswith('@media') or prelude.startswith('@supports'):
                children, i = parse(s, i + 1)
                items.append((prelude, children))
            else:
                depth, j = 1, i + 1
                while depth:
                    if s[j] == '{':
                        depth += 1
                    elif s[j] == '}':
                        depth -= 1
                    j += 1
                items.append((prelude, s[i + 1:j - 1]))
                i = j
                continue
        elif c == '}':
            return items, i + 1
        else:
            buf += c
        i += 1
    return items, i


def prefix(sel):
    out = []
    for part in sel.split(','):
        p = part.strip()
        if not p or p.startswith(':root') or p.startswith('html') or p.startswith('[data-bs-theme'):
            continue
        if p.startswith('body'):
            out.append("[data-bs-theme='dark'] " + p)
        else:
            out.append("[data-bs-theme='dark'] " + p)
    return ',\n'.join(out)


def emit(items):
    out = []
    for prelude, body in items:
        if isinstance(body, list):
            inner = emit(body)
            if inner:
                out.append(prelude + ' {\n' + inner + '}\n')
            continue
        if prelude.startswith('@') or SKIP_SEL.search(prelude):
            continue
        decls = []
        colors = []
        for d in body.split(';'):
            if ':' not in d:
                continue
            prop, val = d.split(':', 1)
            prop = prop.strip()
            if prop.startswith('--') and re.search(r'(soft|line|bg|tint|light)$', prop):
                nv, ch = convert_with(val.strip(), is_light, border_of if prop.endswith('line') else dark_of)
                if ch:
                    decls.append(f'  {prop}: {nv};')
                continue
            if prop == 'color':
                nv, ch = convert_with(val.strip(), dark_saturated, text_of)
                if ch:
                    colors.append(f'  {prop}: {nv};')
                continue
            if prop.startswith('border') and 'radius' not in prop and 'width' not in prop and 'style' not in prop:
                nv, ch = convert_with(val.strip(), pastel, border_of)
                if ch:
                    decls.append(f'  {prop}: {nv};')
                continue
            if prop not in ('background', 'background-color', 'background-image'):
                continue
            nv, ch = convert(val.strip())
            if ch:
                decls.append(f'  {prop}: {nv};')
        sel = prefix(prelude)
        if decls and any(not x.lstrip().startswith('border') for x in decls):
            decls += colors
        if decls and sel:
            out.append(sel + ' {\n' + '\n'.join(decls) + '\n}\n')
    return ''.join(out)


parts = ['/* Généré par client/scripts/gen-dark-theme.py (ne pas modifier à la main) */\n']
total = 0
for f in sorted(glob.glob(os.path.join(STYLES, '*.css'))):
    name = os.path.basename(f)
    if name in SKIP_FILES:
        continue
    items, _ = parse(strip_comments(open(f, encoding='utf8').read()))
    css = emit(items)
    if css:
        n = css.count('{') - css.count('@media')
        total += n
        parts.append(f'\n/* --- {name} --- */\n' + css)
        print(name, n)
open(os.path.join(STYLES, 'theme-dark.css'), 'w', encoding='utf8').write(''.join(parts))
print('total', total)
