import math, subprocess, sys
import wave as wavmod
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H, S, FPS = 1280, 720, 2, 24
OUT = sys.argv[1]
FB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
_fc = {}
def font(sz, bold=True):
    k = (sz, bold)
    if k not in _fc:
        _fc[k] = ImageFont.truetype(FB if bold else FR, int(sz * S))
    return _fc[k]

INK = (30, 30, 40)
PINK = (214, 60, 130)
GREEN = (70, 160, 90)
SEA = (70, 160, 210)
SAND = (240, 215, 160)
CREAM = (252, 248, 238)
GOLD = (235, 175, 40)

def ease(t):
    t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
def seg(t, a, b):
    return ease((t - a) / (b - a)) if b > a else float(t >= a)
def lerp(a, b, k): return a + (b - a) * k

class C:
    def __init__(s, bg):
        s.im = Image.new("RGB", (W * S, H * S), bg); s.d = ImageDraw.Draw(s.im)
    def line(s, pts, c=INK, w=6):
        p = [(x * S, y * S) for x, y in pts]
        s.d.line(p, fill=c, width=int(w * S), joint="curve")
        r = w * S / 2
        for x, y in p: s.d.ellipse([x - r, y - r, x + r, y + r], fill=c)
    def circ(s, x, y, r, fill=None, out=INK, w=6):
        s.d.ellipse([(x - r) * S, (y - r) * S, (x + r) * S, (y + r) * S], fill=fill,
                    outline=out, width=int(w * S) if out else 0)
    def rect(s, x0, y0, x1, y1, fill, out=None, w=4, r=0):
        s.d.rounded_rectangle([x0 * S, y0 * S, x1 * S, y1 * S], radius=r * S, fill=fill,
                              outline=out, width=int(w * S) if out else 0)
    def poly(s, pts, fill, out=None, w=4):
        s.d.polygon([(x * S, y * S) for x, y in pts], fill=fill, outline=out, width=int(w * S) if out else 0)
    def text(s, x, y, t, sz=36, c=INK, bold=True, anchor="mm"):
        s.d.text((x * S, y * S), t, font=font(sz, bold), fill=c, anchor=anchor)
    def frame(s):
        return s.im.resize((W, H), Image.LANCZOS)

def limb(x, y, a1, a2, l1, l2):
    ex, ey = x + l1 * math.sin(a1), y + l1 * math.cos(a1)
    hx, hy = ex + l2 * math.sin(a1 + a2), ey + l2 * math.cos(a1 + a2)
    return [(x, y), (ex, ey), (hx, hy)]

def stick(c, x, y, sc=1.0, pose=None, col=INK, shirt=None, hat=False, tudung=None, face=1, turtle=False):
    """x,y = feet position on ground. pose dict of angles (radians, 0 = straight down)."""
    p = dict(la=0.3, le=0.2, ra=-0.3, re=-0.2, ll=0.15, lk=0, rl=-0.15, rk=0, bob=0, lean=0)
    if pose: p.update(pose)
    L = 46 * sc
    hip = (x, y - 2 * L + p["bob"])
    neck = (hip[0] + math.sin(p["lean"]) * 1.4 * L, hip[1] - 1.4 * L)
    head = (neck[0], neck[1] - 0.55 * L)
    w = 6 * sc
    if turtle:  # shell behind body
        c.d.ellipse([(hip[0] - 0.62 * L) * S, (neck[1] + 0.05 * L) * S, (hip[0] + 0.62 * L) * S, (hip[1] + 0.25 * L) * S],
                    fill=(150, 110, 60), outline=INK, width=int(4 * sc * S))
        for i in range(3):
            yy = lerp(neck[1] + 0.3 * L, hip[1], i / 2.5)
            c.line([(hip[0] - 0.35 * L, yy), (hip[0] + 0.35 * L, yy)], (110, 80, 40), 3 * sc)
    for k in ("l", "r"):
        c.line(limb(*hip, p[k + "l"], p[k + "k"], 0.95 * L, 0.95 * L), col, w)
    c.line([hip, neck], col, w)
    if shirt:
        c.line([(hip[0], hip[1] - 0.05 * L), neck], shirt, w * 3.2)
        for i in range(4):
            yy = lerp(neck[1] + 0.2 * L, hip[1] - 0.2 * L, i / 3)
            c.circ(neck[0] + (i % 2 - 0.5) * 0.12 * L, yy, 2.5 * sc, fill=INK, out=None)
    if tudung:
        c.poly([(head[0] - 0.55 * L, head[1]), (head[0] + 0.55 * L, head[1]),
                (neck[0] + 0.5 * L, neck[1] + 0.35 * L), (neck[0] - 0.5 * L, neck[1] + 0.35 * L)], tudung)
    for k in ("l", "r"):
        sgn = 1 if k == "r" else -1
        c.line(limb(*neck, p[k + "a"], p[k + "e"], 0.8 * L, 0.75 * L), col, w)
    hr = 0.5 * L
    c.circ(*head, hr, fill=(150, 210, 150) if turtle else CREAM, out=col, w=w)
    if tudung:
        c.d.arc([(head[0] - hr * 1.15) * S, (head[1] - hr * 1.15) * S, (head[0] + hr * 1.15) * S, (head[1] + hr * 1.15) * S],
                180, 360, fill=tudung, width=int(hr * 0.45 * S))
    ex = 0.3 * hr * face
    for dx in (-0.25, 0.35):
        c.circ(head[0] + ex + dx * hr, head[1] - 0.1 * hr, 3 * sc, fill=INK, out=None)
    c.d.arc([(head[0] + ex - 0.3 * hr) * S, (head[1] - 0.1 * hr) * S, (head[0] + ex + 0.4 * hr) * S, (head[1] + 0.45 * hr) * S],
            20, 160, fill=INK, width=int(3 * sc * S))
    if hat:  # terendak
        c.poly([(head[0] - 1.6 * hr, head[1] - 0.45 * hr), (head[0] + 1.6 * hr, head[1] - 0.45 * hr),
                (head[0], head[1] - 1.7 * hr)], (196, 150, 90), INK, 3 * sc)
    return dict(head=head, neck=neck, hip=hip, L=L)

def walk(t, speed=1.0, amp=0.5):
    ph = t * 2 * math.pi * speed * 1.6
    s = math.sin(ph)
    return dict(ll=amp * s, rl=-amp * s, lk=-0.4 * max(0, -s) , rk=-0.4 * max(0, s),
                la=-0.5 * s, ra=0.5 * s, le=-0.3, re=-0.3, bob=-abs(math.cos(ph)) * 4)

def wave(t):
    return dict(ra=-2.6 + 0.35 * math.sin(t * 12), re=-0.5)

def caption(c, txt, k=1.0):
    if not txt: return
    a = int(220 * k)
    ov = Image.new("RGBA", c.im.size, (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
    od.rounded_rectangle([60 * S, 620 * S, (W - 60) * S, 700 * S], radius=18 * S, fill=(20, 20, 35, a))
    c.im.paste(ov, (0, 0), ov); c.d = ImageDraw.Draw(c.im)
    lines = txt.split("\n")
    for i, ln in enumerate(lines):
        c.text(W / 2, 660 + (i - (len(lines) - 1) / 2) * 32, ln, 26, (255, 255, 255))

def header(c, t, txt, col=INK):
    k = seg(t, 0, 0.5)
    c.text(W / 2, lerp(-30, 52, k), txt, 40, col)

def ground(c, y=560, col=(200, 200, 190)):
    c.line([(0, y), (W, y)], col, 4)

def kenanga(c, x, y, r, rot=0, col=(240, 205, 60)):
    for i in range(8):
        a = rot + i * math.pi / 4
        px, py = x + math.cos(a) * r * 0.75, y + math.sin(a) * r * 0.75
        pts = []
        for j in range(16):
            b = j / 16 * 2 * math.pi
            ux, uy = math.cos(b) * r * 0.65, math.sin(b) * r * 0.18
            pts.append((px + ux * math.cos(a) - uy * math.sin(a), py + ux * math.sin(a) + uy * math.cos(a)))
        c.poly(pts, col, (170, 130, 20), 2)
    c.circ(x, y, r * 0.2, fill=(120, 150, 50), out=None)

# ---------------- scenes ----------------
def s_title(t):
    c = C((255, 244, 214))
    for i in range(6):
        kenanga(c, 120 + i * 210, 70 + 20 * math.sin(t * 2 + i), 34, t + i)
    k = seg(t, 0.2, 1.2)
    c.text(W / 2, 190, "TRULY TERENGGANU", lerp(10, 72, k), PINK)
    c.text(W / 2, 255, "Enam Kluster Tarikan Pelancongan", 32 * seg(t, 0.8, 1.6) + 1, INK, False)
    ground(c)
    x = lerp(-80, 560, seg(t, 0.5, 3.5))
    pose = walk(t) if t < 3.5 else wave(t)
    stick(c, x, 560, 1.1, pose, hat=True)
    x2 = lerp(W + 80, 720, seg(t, 0.8, 3.8))
    pose2 = walk(t + .3) if t < 3.8 else dict(la=2.6 - 0.35 * math.sin(t * 12), le=0.5)
    stick(c, x2, 560, 1.1, pose2, tudung=(200, 120, 160), face=-1)
    caption(c, "Kisah ringkas dalam animasi orang lidi", seg(t, 2, 2.5))
    return c

def s_speech(t):
    c = C((242, 235, 225))
    for i in range(7):
        c.rect(40 + i * 180, 80, 200 + i * 180, 520, (225, 210, 185), (200, 185, 160), 3)
    header(c, t, "Majlis Makan Malam Silang Budaya")
    ground(c, 560, (160, 140, 120))
    gest = math.sin(t * 5)
    stick(c, 660, 560, 1.25, dict(ra=-1.6 + 0.4 * gest, re=-0.6 + 0.3 * gest, la=0.25, le=0.1, lean=0.03),
          shirt=PINK, face=-1)
    # podium + mic
    c.poly([(440, 380), (640, 380), (620, 560), (460, 560)], (40, 40, 50))
    c.rect(420, 350, 660, 410, (250, 250, 245), INK, 3, 4)
    c.text(540, 372, "St.GILES", 24, INK); c.text(540, 397, "WEMBLEY Penang", 12, INK, False)
    c.line([(470, 560), (520, 340), (590, 300)], (60, 60, 60), 4)
    c.rect(588, 292, 612, 306, (40, 40, 40))
    # sound waves
    for i in range(3):
        r = 20 + ((t * 60 + i * 25) % 75)
        c.d.arc([(560 - r) * S, (300 - r) * S, (560 + r) * S, (300 + r) * S], 200, 250, fill=(150, 150, 150), width=3 * S)
    caption(c, "Dato' Razali Idris berucap di Hotel St. Giles Wembley,\nPulau Pinang — Program Truly Terengganu Tour", seg(t, .5, 1))
    return c

def icon(c, i, x, y, k):
    r = 58 * k
    if r < 1: return
    c.circ(x, y, r, fill=(255, 255, 255), out=INK, w=4)
    s = k
    if i == 0:  # city
        for j, h in enumerate((40, 60, 30)):
            c.rect(x - 32 * s + j * 22 * s, y + 28 * s - h * s, x - 14 * s + j * 22 * s, y + 28 * s, (120, 140, 200))
    elif i == 1:  # island
        c.d.chord([(x - 40 * s) * S, (y) * S, (x + 40 * s) * S, (y + 50 * s) * S], 180, 360, fill=SAND)
        c.line([(x, y + 10 * s), (x + 4 * s, y - 25 * s)], (120, 80, 40), 4 * s)
        for a in (-0.8, 0, 0.8):
            c.line([(x + 4 * s, y - 25 * s), (x + 4 * s + 22 * s * math.sin(a + 1.6), y - 25 * s + 12 * s * math.cos(a))], GREEN, 5 * s)
        c.line([(x - 45 * s, y + 28 * s), (x + 45 * s, y + 28 * s)], SEA, 6 * s)
    elif i == 2:  # Kenyir lake & hills
        c.poly([(x - 45 * s, y + 20 * s), (x - 15 * s, y - 30 * s), (x + 10 * s, y + 20 * s)], (90, 150, 90))
        c.poly([(x - 5 * s, y + 20 * s), (x + 22 * s, y - 15 * s), (x + 45 * s, y + 20 * s)], (60, 120, 70))
        c.rect(x - 45 * s, y + 20 * s, x + 45 * s, y + 34 * s, SEA)
    elif i == 3:  # culture: wau
        c.poly([(x, y - 40 * s), (x + 35 * s, y), (x, y + 15 * s), (x - 35 * s, y)], PINK, INK, 3)
        c.poly([(x - 20 * s, y + 15 * s), (x + 20 * s, y + 15 * s), (x, y + 40 * s)], GOLD, INK, 3)
    elif i == 4:  # nature tree
        c.line([(x, y + 38 * s), (x, y)], (120, 80, 40), 8 * s)
        c.circ(x, y - 12 * s, 30 * s, fill=GREEN, out=None)
    elif i == 5:  # mosque
        c.rect(x - 30 * s, y, x + 30 * s, y + 35 * s, (240, 240, 240), INK, 2)
        c.d.pieslice([(x - 24 * s) * S, (y - 30 * s) * S, (x + 24 * s) * S, (y + 18 * s) * S], 180, 360, fill=GOLD)
        c.line([(x + 40 * s, y + 35 * s), (x + 40 * s, y - 35 * s)], INK, 5 * s)
        c.line([(x - 40 * s, y + 35 * s), (x - 40 * s, y - 35 * s)], INK, 5 * s)

CL = ["Bandaraya\nKuala Terengganu", "Pulau &\nPantai", "Kenyir\nGeopark", "Seni, Budaya\n& Warisan", "Alam\nSemula Jadi", "Pelancongan\nIslam"]
def s_clusters(t):
    c = C((235, 246, 252))
    header(c, t, "6 Kluster Utama Pelancongan")
    ground(c)
    for i in range(6):
        k = seg(t, 0.6 + i * 0.7, 1.0 + i * 0.7)
        x = 340 + (i % 3) * 300; y = 175 + (i // 3) * 215
        icon(c, i, x, y, k)
        if k > 0.5:
            for j, ln in enumerate(CL[i].split("\n")):
                c.text(x, y + 78 + j * 24, ln, 20, INK)
    cur = min(5, int(max(0, t - 0.6) / 0.7))
    tx = 340 + (cur % 3) * 300; ty = 175 + (cur // 3) * 215
    ang = math.atan2(tx - 120, -(ty - 420))
    stick(c, 110, 560, 1.0, dict(la=ang + 0.05 * math.sin(t * 8), le=0, ra=-0.4, re=-0.4))
    caption(c, "Bandaraya KT • Pulau & Pantai • Kenyir Geopark\nSeni, Budaya & Warisan • Alam Semula Jadi • Pelancongan Islam", seg(t, 4.5, 5))
    return c

def s_beach(t):
    c = C((180, 225, 250))
    c.circ(1120, 100, 50, fill=(255, 220, 90), out=None)
    c.rect(0, 330, W, 720, SEA)
    for i in range(8):
        x = (i * 190 + t * 40) % (W + 100) - 50
        c.d.arc([(x - 40) * S, 340 * S, (x + 40) * S, 370 * S], 200, 340, fill=(255, 255, 255), width=3 * S)
    c.poly([(0, 330), (420, 330), (300, 720), (0, 720)], SAND)
    # islands
    for i, (ix, iw) in enumerate([(600, 90), (760, 60), (880, 110), (1030, 70), (1150, 50), (690, 40), (980, 45)]):
        if seg(t, 0.5 + i * 0.25, 0.8 + i * 0.25) > 0:
            k = seg(t, 0.5 + i * 0.25, 0.8 + i * 0.25)
            c.d.chord([(ix - iw) * S, (330 - 40 * k) * S, (ix + iw) * S, (330 + 40 * k) * S], 180, 360, fill=(110, 170, 90))
    # diver
    dx = 500 + 200 * math.sin(t * 0.6); dy = 520 + 20 * math.sin(t * 1.3)
    c.line([(dx - 60, dy), (dx + 30, dy)], INK, 6)
    c.circ(dx + 52, dy - 6, 22, fill=CREAM)
    c.rect(dx + 48, dy - 18, dx + 70, dy - 2, (120, 200, 230), INK, 2, 4)
    c.line([(dx - 60, dy), (dx - 100, dy - 15 + 10 * math.sin(t * 8))], INK, 6)
    c.line([(dx - 60, dy), (dx - 100, dy + 15 - 10 * math.sin(t * 8))], INK, 6)
    c.line([(dx, dy), (dx + 40, dy + 30 + 10 * math.sin(t * 6))], INK, 6)
    for b in range(4):
        by = dy - 40 - ((t * 60 + b * 30) % 120)
        c.circ(dx + 60 + 8 * math.sin(t * 3 + b), by, 6, fill=None, out=(255, 255, 255), w=2)
    stick(c, 150, 600, 1.0, wave(t), hat=True)
    nums = [("244 km", "pantai Kemaman–Besut"), ("7", "pulau peranginan"), ("128", "tapak selaman")]
    for i, (a, b) in enumerate(nums):
        k = seg(t, 1.5 + i * 1.0, 2.0 + i * 1.0)
        if k > 0:
            c.rect(470 + i * 260, 70, 700 + i * 260, 170, (255, 255, 255), INK, 3, 16)
            c.text(585 + i * 260, 108, a, 40 * k + 1, PINK); c.text(585 + i * 260, 148, b, 14, INK)
    caption(c, "244 km pantai, 7 pulau peranginan utama dan 128 tapak selaman", seg(t, 1, 1.5))
    return c

STOPS = [("Kuala Terengganu", 1000, 300), ("Pulau Pinang", 260, 180), ("Perak", 380, 330), ("Kuala Lumpur", 470, 470)]
def s_tour(t):
    c = C((240, 248, 235))
    header(c, t, "Jelajah 4 Hari 3 Malam")
    # route
    pts = [(x, y) for _, x, y in STOPS]
    for i in range(3):
        a, b = pts[i], pts[i + 1]
        for j in range(20):
            if j % 2 == 0:
                c.line([(lerp(a[0], b[0], j / 20), lerp(a[1], b[1], j / 20)), (lerp(a[0], b[0], (j + 1) / 20), lerp(a[1], b[1], (j + 1) / 20))], (150, 150, 150), 4)
    for n, x, y in STOPS:
        c.circ(x, y, 14, fill=PINK, out=INK, w=3)
        c.text(x, y - 32, n, 22, INK)
    prog = seg(t, 0.8, 6.5) * 3
    i = min(2, int(prog)); f = prog - i
    bx, by = lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f)
    # motorcycle with stick rider
    for off in (0, 1, 2):
        ox, oy = bx + off * 50, by + 40 + off * 18
        c.circ(ox - 25, oy + 30, 13, fill=None, out=INK, w=4); c.circ(ox + 25, oy + 30, 13, fill=None, out=INK, w=4)
        c.line([(ox - 25, oy + 30), (ox, oy + 12), (ox + 25, oy + 30)], (200, 40, 40), 5)
        c.line([(ox + 18, oy + 8), (ox + 25, oy + 30)], INK, 4)
        c.line([(ox - 4, oy + 10), (ox - 2, oy - 22)], INK, 4)
        c.line([(ox - 2, oy - 16), (ox + 18, oy + 6)], INK, 4)
        c.line([(ox - 4, oy + 10), (ox + 8, oy + 24)], INK, 4)
        c.circ(ox, oy - 32, 10, fill=(230, 60, 60), out=INK, w=3)
    for j, (a, b) in enumerate([("85", "peserta delegasi"), ("30", "penunggang motosikal"), ("+", "industri pelancongan, pegawai\n& pasukan kebudayaan")]):
        k = seg(t, 1 + j * 1.2, 1.5 + j * 1.2)
        if k > 0:
            c.rect(780, 360 + j * 80, 1220, 430 + j * 80, (255, 255, 255), INK, 3, 12)
            c.text(830, 395 + j * 80, a, 34 * k + 1, PINK)
            ls = b.split("\n")
            for q, ln in enumerate(ls):
                c.text(880, 395 + j * 80 + (q - (len(ls) - 1) / 2) * 22, ln, 18, INK, True, "lm")
    caption(c, "Delegasi Terengganu: dari Kuala Terengganu ke Pulau Pinang,\nPerak dan Kuala Lumpur", seg(t, .5, 1))
    return c

def s_stats(t):
    c = C((250, 245, 255))
    header(c, t, "Survei Pelancongan Domestik 2025 (DOSM)")
    ground(c, 560)
    bars = [("15.46 juta", "pelawat domestik", 15.46, SEA), ("5.2 juta", "pelancong menginap", 5.2, GREEN),
            ("RM5.8 bilion", "penerimaan", 5.8 * 2, GOLD), ("353,348", "pengunjung Taman Laut", 3.5, PINK)]
    for i, (v, l, h, col) in enumerate(bars):
        k = seg(t, 0.6 + i * 0.9, 1.4 + i * 0.9)
        x = 380 + i * 230
        hh = h * 22 * k
        c.rect(x - 60, 560 - hh, x + 60, 560, col, INK, 3, 6)
        if k > 0.3:
            c.text(x, 560 - hh - 28, v, 26, INK)
            c.text(x, 590, l, 17, INK, False)
    jump = abs(math.sin(t * 5)) * 30 if t > 4.5 else 0
    pose = dict(ra=-2.7, la=2.7, re=0, le=0, ll=0.4, rl=-0.4) if jump > 5 else dict(ra=-2.2, la=0.4, re=-0.3, le=0.3)
    stick(c, 130, 560 - jump, 1.05, pose, hat=True)
    caption(c, "15.46 juta pelawat domestik, 5.2 juta menginap, RM5.8 bilion\n353,348 pengunjung ke Taman Laut pada 2025", seg(t, .5, 1))
    return c

def s_mascot(t):
    c = C((230, 250, 240))
    header(c, t, "Maskot: Mek Ara & Awang Nelang", (40, 110, 60))
    ground(c, 560)
    kenanga(c, 640, 180, 60 * seg(t, 0.3, 1.2) + 1, t * 0.6)
    c.text(640, 275, "Bunga Kenanga Lapan Kelopak", 22 * seg(t, 1, 1.5) + 1, INK)
    hop = abs(math.sin(t * 4)) * 18
    x1 = lerp(-100, 400, seg(t, 0.5, 2.5)); x2 = lerp(W + 100, 880, seg(t, 0.7, 2.7))
    p1 = walk(t) if t < 2.5 else dict(la=2.4 - 0.4 * math.sin(t * 10), ra=-2.4 + 0.4 * math.sin(t * 10), le=0.3, re=-0.3)
    p2 = walk(t + .2) if t < 2.7 else dict(ra=-1.4, re=-0.9, la=0.3)
    stick(c, x1, 560 - (hop if t > 2.5 else 0), 1.0, p1, col=(40, 110, 60), tudung=(205, 140, 170), hat=True, turtle=True)
    stick(c, x2, 560, 1.05, p2, col=(40, 110, 60), hat=True, turtle=True, face=-1)
    if t > 2.5:
        c.text(x1, 595, "Mek Ara", 24, (40, 110, 60)); c.text(x2, 595, "Awang Nelang", 24, (40, 110, 60))
    caption(c, "Bunga identiti negeri dan maskot pelancongan baharu", seg(t, .5, 1))
    return c

def s_calendar(t):
    c = C((255, 250, 235))
    header(c, t, "Kalendar Acara 2027")
    ground(c)
    c.rect(220, 110, 560, 330, (255, 255, 255), INK, 4, 12)
    c.rect(220, 110, 560, 160, PINK, INK, 4, 12)
    c.text(390, 136, "2027", 30, (255, 255, 255))
    c.text(300, 220, str(int(17 * seg(t, .5, 2))), 64, PINK); c.text(300, 280, "acara utama", 18, INK)
    c.text(470, 220, str(int(149 * seg(t, .5, 2))), 64, SEA); c.text(470, 280, "acara sampingan", 18, INK)
    ev = [("Februari", "Pelita Raya Terengganu"), ("April–Mei", "Musim Candat Sotong"), ("September", "Karnival Pantai Terengganu")]
    for i, (m, e) in enumerate(ev):
        k = seg(t, 1.5 + i * 1.1, 2.0 + i * 1.1)
        if k > 0:
            y = 110 + i * 85
            x = lerp(1300, 640, k)
            c.rect(x, y, x + 560, y + 75, (255, 255, 255), INK, 3, 12)
            c.text(x + 20, y + 24, m, 20, PINK, True, "lm"); c.text(x + 20, y + 52, e, 22, INK, True, "lm")
    # squid jigging stick figure: boat & lantern
    bx = 1060 + 10 * math.sin(t * 2)
    c.poly([(bx - 90, 540), (bx + 90, 540), (bx + 60, 585), (bx - 60, 585)], (150, 90, 50), INK, 3)
    stick(c, bx - 20, 540, 0.7, dict(ra=-1.9 + 0.2 * math.sin(t * 6), re=-0.4, la=0.3))
    c.line([(bx + 10, 470 + 6 * math.sin(t * 6)), (bx + 70, 440), (bx + 75, 600)], INK, 2)
    c.circ(bx - 60, 510, 10 + 2 * math.sin(t * 9), fill=(255, 230, 120), out=GOLD, w=3)
    stick(c, 300, 560, 0.9, dict(la=2.0, le=0.5, ra=-0.3, lean=0.05), hat=True)
    caption(c, "Dilancarkan 24 November: 17 acara utama, 149 acara sampingan", seg(t, .5, 1))
    return c

def s_end(t):
    c = C((255, 244, 214))
    ground(c)
    k = seg(t, 0, 1.5)
    xa = lerp(250, 565, k); xb = lerp(1030, 715, k)
    shake = math.sin(t * 14) * 0.15 if k >= 1 else 0
    stick(c, xa, 560, 1.1, dict(la=1.3 + shake, le=0.3, ra=-0.3) if k >= 1 else walk(t), hat=True)
    stick(c, xb, 560, 1.1, dict(ra=-1.3 - shake, re=-0.3, la=0.3) if k >= 1 else walk(t + .3), face=-1, col=(40, 70, 150))
    c.text(620, 595, "Terengganu", 22, INK, True, "rm"); c.text(660, 595, "Pulau Pinang", 22, (40, 70, 150), True, "lm")
    if k >= 1:
        for i in range(10):
            a = i / 10 * 2 * math.pi + t
            r = 60 + 40 * ((t * 1.5) % 1)
            c.circ(640 + math.cos(a) * r, 330 + math.sin(a) * r * 0.6, 5, fill=GOLD, out=None)
    c.text(W / 2, 110, "Promosi silang • Pertukaran budaya • Jaringan industri", 26, INK)
    c.text(W / 2, 170, "TRULY TERENGGANU", 56 * seg(t, 1, 2) + 1, PINK)
    caption(c, "Sumber: trdi.my — Terengganu Tawar Enam Kluster Tarikan Pelancongan", seg(t, 1.5, 2))
    return c

SCENES = [(s_title, 6), (s_speech, 7), (s_clusters, 7.5), (s_beach, 7), (s_tour, 8), (s_stats, 7.5),
          (s_mascot, 7), (s_calendar, 7.5), (s_end, 6)]

def main():
    total = sum(d for _, d in SCENES)
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                           "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", OUT + ".noaudio.mp4"],
                          stdin=subprocess.PIPE)
    prev = None
    for si, (fn, dur) in enumerate(SCENES):
        n = int(dur * FPS)
        for f in range(n):
            t = f / FPS
            im = fn(t).frame()
            if f < 6 and prev is not None:  # crossfade
                im = Image.blend(prev, im, (f + 1) / 7)
            ff.stdin.write(im.tobytes())
            last = im
        prev = last
        print("scene", si, "done", flush=True)
    ff.stdin.close(); ff.wait()
    music(total, OUT + ".wav")

def music(total, path):
    sr = 44100
    N = int(total * sr); out = np.zeros(N)
    bpm = 104; beat = 60 / bpm
    scale = [0, 2, 4, 7, 9, 12, 14, 16]
    mel = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 5, 7, 5, 4, 2]
    bass = [0, 0, -5, -5, -3, -3, -7, -7]
    def tone(f, d, amp, decay=6):
        tt = np.arange(int(d * sr)) / sr
        env = np.exp(-tt * decay) * np.minimum(1, tt * 200)
        return amp * env * (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(4 * np.pi * f * tt))
    base = 293.66
    i = 0; t = 0.0
    while t < total:
        st = int(t * sr)
        n = scale[mel[i % 16]]
        w = tone(base * 2 ** (n / 12), beat * 0.9, 0.18)
        e = min(N, st + len(w)); out[st:e] += w[:e - st]
        if i % 2 == 0:
            b = tone(base / 2 * 2 ** (bass[(i // 2) % 8] / 12), beat * 1.8, 0.2, 3)
            e = min(N, st + len(b)); out[st:e] += b[:e - st]
        t += beat / 2 if i % 4 in (1, 3) else beat / 2
        i += 1
    fade = int(2 * sr); out[-fade:] *= np.linspace(1, 0, fade); out[:sr // 2] *= np.linspace(0, 1, sr // 2)
    out = out / np.max(np.abs(out)) * 0.6
    with wavmod.open(path, "w") as wf:
        wf.setnchannels(1); wf.setsampwidth(2); wf.setframerate(sr)
        wf.writeframes((out * 32767).astype(np.int16).tobytes())

if __name__ == "__main__":
    if len(sys.argv) > 2:  # preview frames
        for si, (fn, d) in enumerate(SCENES):
            fn(d * 0.8).frame().save(f"{OUT}_prev{si}.png")
    else:
        main()
