# Generates the six mounting-option illustrations as isometric line drawings
# seen from below (camera direction (1,1,-1)), one shared heater model so every
# card reads as the same product. Painter's order is explicit per scene.
# Output: ../assets/svg/mount-*.svg
import math, pathlib

OUT = pathlib.Path(__file__).resolve().parent.parent / 'assets' / 'svg'
INK = '#161513'
SOFT = '#9C978F'
PLANE = '#F3F1EE'

C = (1, 1, -1)                     # towards the camera: below, front, right
def norm(v):
    l = math.sqrt(sum(a * a for a in v)); return tuple(a / l for a in v)
def cross(a, b):
    return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])
def dot(a, b): return sum(x * y for x, y in zip(a, b))
def add(*vs): return tuple(sum(c) for c in zip(*vs))
def mul(v, k): return tuple(a * k for a in v)
CN = norm(C)
R = norm(cross(C, (0, 0, 1)))
U = norm(cross(R, C))
def P(p):                          # world -> screen (y down)
    return (dot(p, R), -dot(p, U))

class Scene:
    def __init__(self):
        self.parts = []; self.pts = []
    def track(self, pts):
        self.pts += pts
    def poly(self, pts3, fill='#fff', stroke=INK, w=1.1, cls='', extra=''):
        s = [P(p) for p in pts3]; self.track(s)
        d = 'M' + 'L'.join(f'{x:.2f} {y:.2f}' for x, y in s) + 'Z'
        c = f' class="{cls}"' if cls else ''
        self.parts.append(f'<path{c} d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{w}" stroke-linejoin="round" vector-effect="non-scaling-stroke"{extra}/>')
    def holed(self, outer, inner, fill=PLANE, stroke=SOFT, w=1):
        so = [P(p) for p in outer]; si = [P(p) for p in inner]; self.track(so)
        f = lambda s: 'M' + 'L'.join(f'{x:.2f} {y:.2f}' for x, y in s) + 'Z'
        self.parts.append(f'<path d="{f(so)}{f(si)}" fill="{fill}" fill-rule="evenodd" stroke="{stroke}" stroke-width="{w}" vector-effect="non-scaling-stroke"/>')
    def line(self, a, b, stroke=INK, w=.7, cls=''):
        (x1, y1), (x2, y2) = P(a), P(b)
        c = f' class="{cls}"' if cls else ''
        self.parts.append(f'<path{c} d="M{x1:.2f} {y1:.2f}L{x2:.2f} {y2:.2f}" stroke="{stroke}" stroke-width="{w}" vector-effect="non-scaling-stroke"/>')
    def face_group(self, o, u, v, body):
        """Draw 2D detail (s along u, t along v) on a world face via an affine matrix."""
        a = P(add(o, u)); b = P(add(o, v)); z = P(o)
        m = (a[0]-z[0], a[1]-z[1], b[0]-z[0], b[1]-z[1], z[0], z[1])
        self.parts.append('<g transform="matrix(%s)">%s</g>' % (' '.join(f'{x:.4f}' for x in m), body))
    def svg(self, pad=10, fade=None):
        xs = [p[0] for p in self.pts]; ys = [p[1] for p in self.pts]
        x0, y0 = min(xs) - pad, min(ys) - pad
        w, h = max(xs) - x0 + pad, max(ys) - y0 + pad
        defs = ''
        if fade:
            defs = fade(x0, y0, w, h)
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:.1f} {y0:.1f} {w:.1f} {h:.1f}" '
                f'fill="none" stroke-linecap="round" aria-hidden="true">{defs}' + ''.join(self.parts) + '</svg>')

class Box:
    """Oriented box: origin o, unit axes ex/ey/ez (world), sizes a/b/c."""
    def __init__(self, o, a, b, c, ex=(1, 0, 0), ey=(0, 1, 0), ez=(0, 0, 1)):
        self.o, self.a, self.b, self.c = o, a, b, c
        self.ex, self.ey, self.ez = ex, ey, ez
    def pt(self, i, j, k):
        return add(self.o, mul(self.ex, i), mul(self.ey, j), mul(self.ez, k))
    def faces(self):
        a, b, c = self.a, self.b, self.c
        X, Y, Z = mul(self.ex, a), mul(self.ey, b), mul(self.ez, c)
        o = self.o
        # name, origin, u, v, outward normal
        return [
            ('bottom', o, X, Y, mul(self.ez, -1)),
            ('top', add(o, Z), X, Y, self.ez),
            ('back', o, X, Z, mul(self.ey, -1)),
            ('front', add(o, Y), X, Z, self.ey),
            ('left', o, Y, Z, mul(self.ex, -1)),
            ('right', add(o, X), Y, Z, self.ex),
        ]
    def draw(self, sc, fill='#fff', stroke=INK, w=1.1, detail=None, skip=()):
        for name, o, u, v, n in self.faces():
            if name in skip or dot(n, CN) <= 1e-6:
                continue
            sc.poly([o, add(o, u), add(o, u, v), add(o, v)], fill=fill, stroke=stroke, w=w)
            if detail and name in detail:
                # orient (u,v) so the 2D detail is not mirrored on screen
                a = P(add(o, u)); b = P(add(o, v)); z = P(o)
                det = (a[0]-z[0]) * (b[1]-z[1]) - (a[1]-z[1]) * (b[0]-z[0])
                if det < 0:
                    o, v = add(o, v), mul(v, -1)
                detail[name](sc, o, u, v)

# ---------------------------------------------------------------- the heater
L, D, H = 120.0, 15.0, 7.0

def heater_bottom(sc, o, u, v):
    """Bottom face in unit coords: s in [0,1] along length, t in [0,1] across."""
    # work in real units then scale into the unit square
    sx, sy = 1 / L, 1 / D
    k = f'transform="scale({sx:.6f} {sy:.6f})"'
    ve = 'vector-effect="non-scaling-stroke"'
    g = [f'<g {k}>']
    # reflector window
    g.append(f'<rect x="14" y="2.2" width="{L-17}" height="{D-4.4}" rx="1.2" fill="#fff" stroke="{INK}" stroke-width=".9" {ve}/>')
    for t in (3.8, D - 3.8):
        g.append(f'<path d="M15.5 {t}H{L-4.5}" stroke="{INK}" stroke-width=".55" {ve}/>')
    # coil element
    g.append(f'<path class="coil" d="M16 {D/2-.75}H{L-5}M16 {D/2+.75}H{L-5}" stroke="{INK}" stroke-width=".6" {ve}/>')
    ticks = ''.join(f'M{x:.2f} {D/2-.75}L{x+.5:.2f} {D/2+.75}' for x in [16 + i * .9 for i in range(int((L - 21) / .9))])
    g.append(f'<path class="coil" d="{ticks}" stroke="{INK}" stroke-width=".4" {ve}/>')
    # support clips
    for x in (L * .42, L * .74):
        g.append(f'<rect x="{x:.1f}" y="1.6" width="1.6" height="{D-3.2}" rx=".4" fill="#fff" stroke="{INK}" stroke-width=".7" {ve}/>')
    # end cap screws + logo plate
    for y in (3, D - 3):
        g.append(f'<circle cx="2.4" cy="{y}" r=".55" stroke="{INK}" stroke-width=".5" {ve}/>')
    g.append(f'<rect x="4.2" y="{D/2-2.6}" width="8" height="5.2" rx=".8" fill="#fff" stroke="{INK}" stroke-width=".7" {ve}/>')
    g.append(f'<text x="8.2" y="{D/2+.55}" font-family="Inter,Helvetica,Arial,sans-serif" font-size="1.45" letter-spacing=".22" text-anchor="middle" fill="{INK}" stroke="none">INFRATECH</text>')
    g.append('</g>')
    sc.face_group(o, u, v, ''.join(g))

def heater_front(sc, o, u, v):
    sx, sy = 1 / L, 1 / H
    ve = 'vector-effect="non-scaling-stroke"'
    sc.face_group(o, u, v, f'<g transform="scale({sx:.6f} {sy:.6f})"><path d="M2 {H*.5}H{L-2}" stroke="{INK}" stroke-width=".45" {ve}/></g>')

def heater_end(sc, o, u, v):
    sx, sy = 1 / D, 1 / H
    ve = 'vector-effect="non-scaling-stroke"'
    sc.face_group(o, u, v, f'<g transform="scale({sx:.6f} {sy:.6f})"><rect x="1.2" y="1.2" width="{D-2.4}" height="{H-2.4}" rx=".8" stroke="{INK}" stroke-width=".5" {ve}/></g>')

def heater(sc, o, ex=(1, 0, 0), ey=(0, 1, 0), ez=(0, 0, 1)):
    Box(o, L, D, H, ex, ey, ez).draw(sc, detail={'bottom': heater_bottom, 'front': heater_front, 'right': heater_end})

def bracket(sc, o, a, b, c, **k):
    Box(o, a, b, c, **k).draw(sc, w=.9)

# ---------------------------------------------------------------- scenes
def wall():
    s = Scene()
    s.poly([(-14, 0, -24), (138, 0, -24), (138, 0, 26), (-14, 0, 26)], fill=PLANE, stroke=SOFT, w=1)
    for x in (14, 98):
        bracket(s, (x, 0, -4), 8, 1.2, 15)             # wall plate
        bracket(s, (x + 2.5, 1.2, 1.5), 3, 12, 3.5)    # arm
    heater(s, (0, 13, 0))
    return s.svg()

def under_ceiling():
    s = Scene()
    s.poly([(-16, -26, 42), (140, -26, 42), (140, 34, 42), (-16, 34, 42)], fill=PLANE, stroke=SOFT, w=1)
    Box((-16, 0, 30), 156, 9, 12).draw(s, w=1)                                # steel beam
    for x in (18, 96):
        bracket(s, (x, 2, 26), 6, 5, 4)                # clamp
        bracket(s, (x + 1.5, 3, 15), 3, 3, 11)         # drop
    heater(s, (0, -3, 8))
    return s.svg()

def recessed():
    s = Scene()
    z = 0
    hx0, hx1, hy0, hy1 = -4, L + 4, -4, D + 4
    # cavity walls visible through the opening
    s.poly([(hx0, hy0, z), (hx1, hy0, z), (hx1, hy0, z + 6), (hx0, hy0, z + 6)], fill='#ECEAE6', stroke=SOFT, w=.8)
    s.poly([(hx0, hy0, z), (hx0, hy1, z), (hx0, hy1, z + 6), (hx0, hy0, z + 6)], fill='#E4E1DC', stroke=SOFT, w=.8)
    Box((0, 0, z + 2), L, D, 4).draw(s)
    heater(s, (0, 0, z + 2))
    outer = [(-24, -26, z), (L + 24, -26, z), (L + 24, D + 26, z), (-24, D + 26, z)]
    inner = [(hx0, hy0, z), (hx1, hy0, z), (hx1, hy1, z), (hx0, hy1, z)]
    s.holed(outer, inner)
    # flush trim ring
    t = 4
    tr_out = [(hx0 - t, hy0 - t, z - .3), (hx1 + t, hy0 - t, z - .3), (hx1 + t, hy1 + t, z - .3), (hx0 - t, hy1 + t, z - .3)]
    tr_in = [(hx0, hy0, z - .3), (hx1, hy0, z - .3), (hx1, hy1, z - .3), (hx0, hy1, z - .3)]
    s.holed(tr_out, tr_in, fill='#fff', stroke=INK, w=1)
    return s.svg()

def high_ceiling():
    s = Scene()
    top = 52
    s.poly([(-16, -28, top), (140, -28, top), (140, 38, top), (-16, 38, top)], fill=PLANE, stroke=SOFT, w=1)
    for x in (16, 96):
        bracket(s, (x, 3.5, top - 1.5), 10, 8, 1.5)    # ceiling plate
        bracket(s, (x + 3.8, 6.3, 8), 2.4, 2.4, top - 9.5)  # drop pole
        bracket(s, (x + 1.5, 4.5, 6.5), 7, 6, 1.5)     # saddle
    heater(s, (0, 0, -1))
    return s.svg()

def floor_pole():
    s = Scene()
    heater(s, (0, 0, 14))
    Box((57, 4.5, -150), 6, 6, 160.5).draw(s, w=1.1)  # pole, fades to the floor
    def fade(x0, y0, w, h):
        return (f'<defs><linearGradient id="pf" gradientUnits="userSpaceOnUse" x1="0" y1="{y0+h*.55:.1f}" x2="0" y2="{y0+h:.1f}">'
                f'<stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
                f'<mask id="pm"><rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="url(#pf)"/></mask></defs>')
    # keep the frame on the heater; the pole runs out of it and fades
    pole_parts = s.parts[-3:]; s.parts = s.parts[:-3]
    s.pts = s.pts[:-12] if len(s.pts) > 12 else s.pts
    s.parts.append('<g mask="url(#pm)">' + ''.join(pole_parts) + '</g>')
    bracket(s, (44, 3, 10.5), 32, 9, 3.5)              # T-bracket under the heater
    s.track([P((60, 7, -38))])
    return s.svg(fade=fade)

def coast():
    s = Scene()
    s.poly([(-14, 0, -18), (138, 0, -18), (138, 0, 36), (-14, 0, 36)], fill=PLANE, stroke=SOFT, w=1)
    for z in range(-12, 36, 7):                         # shiplap boards
        s.line((-14, 0, z), (138, 0, z), stroke=SOFT, w=.6)
    s.poly([(-14, 0, 36), (138, 0, 36), (138, 34, 36), (-14, 34, 36)], fill=PLANE, stroke=SOFT, w=1)  # eave soffit
    a = math.radians(32)                                # tilted down towards the deck
    ey = (0, math.cos(a), math.sin(a)); ez = (0, -math.sin(a), math.cos(a))
    for x in (14, 98):
        bracket(s, (x, 0, 2), 8, 1.2, 16)
        Box((x + 2.5, 1.2, 9), 3, 13, 3, ey=(0, 1, 0), ez=(0, 0, 1)).draw(s, w=.9)
    heater(s, (0, 14.5, 4), ey=ey, ez=ez)
    return s.svg()

SCENES = {'mount-wall': wall, 'mount-under': under_ceiling, 'mount-recessed': recessed,
          'mount-high': high_ceiling, 'mount-pole': floor_pole, 'mount-coast': coast}
for name, fn in SCENES.items():
    (OUT / f'{name}.svg').write_text(fn())
    print(name)
