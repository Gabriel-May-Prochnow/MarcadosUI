# Desenha mapas de batalha inventados, com a resposta certa de cada ponto: parede e passagem (vão ou porta).
# Uso: ver LEIA-ME.md.
import sys
from multiprocessing import Pool

import cv2
import numpy as np

cv2.setNumThreads(1)


def ruido(R, h, w, cel, oit=3):
    s = np.zeros((h, w), np.float32)
    a = 1
    t = 0
    for _ in range(oit):
        c = max(1.5, cel)
        g = R.random((int(h / c) + 3, int(w / c) + 3), dtype=np.float32)
        s += a * cv2.resize(g, (w + int(c) * 2, h + int(c) * 2), interpolation=cv2.INTER_CUBIC)[int(c) : int(c) + h, int(c) : int(c) + w]
        t += a
        a *= 0.55
        cel /= 2.2
    return s / t


def cor(R, lo=20, hi=230, sat=0.5):
    v = R.uniform(lo, hi)
    h = R.random() * 180
    s = R.random() ** 1.5 * sat * 255
    if R.random() < 0.45:
        h = R.uniform(5, 25)
    return cv2.cvtColor(np.uint8([[[h, s, v]]]), cv2.COLOR_HSV2RGB)[0, 0].astype(np.float32)


def textura(R, h, w, q, c=None, tipo=None, fino=None):
    c = cor(R) if c is None else c
    n = ruido(R, h, w, R.uniform(0.15, 2) * q)[..., None] - 0.5
    f = R.uniform(0.05, 0.7)
    im = c * (1 + f * n * 2)
    im = im * (1 + R.uniform(0, 0.25) * (R.random((h, w, 1), dtype=np.float32) - 0.5))
    tipo = tipo or R.choice(['liso', 'liso', 'taboa', 'piso', 'xadrez', 'pedra', 'grama'])
    esc = R.uniform(0.35, 0.92)
    if R.random() < 0.2:
        esc = R.uniform(1.1, 1.4)
    yy, xx = np.mgrid[:h, :w]
    if tipo == 'taboa':
        L = max(4, q * R.uniform(0.12, 0.4))
        C = q * R.uniform(1, 4)
        if R.random() < 0.5:
            yy, xx = xx, yy
        fi = (yy // L).astype(int)
        of = R.random(fi.max() + 2) * C
        co = ((xx + of[fi]) // C).astype(int)
        t = R.uniform(-1, 1, (fi.max() + 2, co.max() + 2))
        im = im * (1 + R.uniform(0.03, 0.3) * t[fi, co])[..., None]
        ln = ((yy % L) < 1) | (((xx + of[fi]) % C) < 1)
        im[ln] *= esc
    elif tipo in ('piso', 'xadrez'):
        L = max(4, q * R.choice([0.2, 0.25, 0.33, 0.5, 1, 1.5]))
        o = R.random(2) * L
        i = ((yy + o[0]) // L).astype(int)
        j = ((xx + o[1]) // L).astype(int)
        if tipo == 'xadrez':
            im = np.where(((i + j) % 2 == 0)[..., None], im, im * R.uniform(0.25, 0.85))
        t = R.uniform(-1, 1, (i.max() + 2, j.max() + 2))
        im = im * (1 + R.uniform(0, 0.2) * t[i, j])[..., None]
        im[((yy + o[0]) % L < 1) | ((xx + o[1]) % L < 1)] *= esc
    elif tipo == 'pedra':
        k = max(4, int((w / q) * (h / q) * R.uniform(2, 10)))
        k = min(k, 900)
        s = np.full((h, w), 255, np.uint8)
        p = np.c_[R.integers(0, h, k), R.integers(0, w, k)]
        s[p[:, 0], p[:, 1]] = 0
        d, l = cv2.distanceTransformWithLabels(s, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        t = R.uniform(-1, 1, l.max() + 1)
        im = im * (1 + R.uniform(0.05, 0.25) * t[l])[..., None]
        im[(cv2.Laplacian(l.astype(np.float32), cv2.CV_32F) != 0)] *= esc
    elif tipo == 'grama':
        im = im * (1 + 0.5 * (ruido(R, h, w, max(2, q * 0.08), 1)[..., None] - 0.5))
    return im


def suave(a, s):
    return cv2.GaussianBlur(a.astype(np.float32), (0, 0), max(0.3, s))


def planta(R, H, q):
    """Salas (máscaras) e paredes (segmentos) de um ou mais prédios, em pixels."""
    u = q * (1 if R.random() < 0.7 else R.uniform(0.5, 1.3))
    N = int(H / u)
    of = R.random(2) * u if R.random() < 0.5 else np.zeros(2)
    salas = []

    def partir(x0, y0, x1, y1, lo):
        w, h = x1 - x0, y1 - y0
        if (w < 2 * lo and h < 2 * lo) or (w * h < R.uniform(6, 60) and max(w, h) < 3.2 * lo):
            salas.append((x0, y0, x1, y1))
            return
        v = w > h if R.random() < 0.8 else w <= h
        if v and w >= 2 * lo:
            c = x0 + R.integers(lo, w - lo + 1)
            partir(x0, y0, c, y1, lo)
            partir(c, y0, x1, y1, lo)
        elif not v and h >= 2 * lo:
            c = y0 + R.integers(lo, h - lo + 1)
            partir(x0, y0, x1, c, lo)
            partir(x0, c, x1, y1, lo)
        else:
            salas.append((x0, y0, x1, y1))

    ocup = np.zeros((N + 60, N + 60), np.int32)
    for _ in range(R.integers(1, 7)):
        T = max(6, min(N + 4, 34))
        lo = int(R.integers(2, 6))
        w = int(R.integers(max(3, T // 3), T))
        h = int(R.integers(max(3, T // 3), T))
        x = int(R.integers(-4, max(1, N - 3)))
        y = int(R.integers(-4, max(1, N - 3)))
        if ocup[y + 10 : y + h + 10, x + 10 : x + w + 10].any():
            if R.random() < 0.5:
                continue
        n0 = len(salas)
        partir(x, y, x + w, y + h, lo)
        for k, (a, b, c, d) in enumerate(salas[n0:], n0 + 1):
            ocup[b + 10 : d + 10, a + 10 : c + 10] = k
    if R.random() < 0.35 and len(salas) > 3:  # some com algumas salas
        for k in range(1, len(salas) + 1):
            if R.random() < 0.25:
                ocup[ocup == k] = 0
    # paredes: onde muda o número da sala
    seg = []
    for d in (0, 1):
        o = ocup if d == 0 else ocup.T
        for i in range(1, o.shape[0]):
            j = 0
            while j < o.shape[1]:
                a, b = o[i - 1, j], o[i, j]
                if a != b:
                    k = j
                    while k < o.shape[1] and o[i - 1, k] == a and o[i, k] == b:
                        k += 1
                    s = (
                        ((j - 10) * u + of[0], (i - 10) * u + of[1], (k - 10) * u + of[0], (i - 10) * u + of[1])
                        if d == 0
                        else ((i - 10) * u + of[0], (j - 10) * u + of[1], (i - 10) * u + of[0], (k - 10) * u + of[1])
                    )
                    seg.append((s, a, b))
                    j = k
                else:
                    j += 1
    oc = np.zeros((H, H), np.int32)
    yy, xx = np.mgrid[:H, :H]
    oc = ocup[np.clip(((yy - of[1]) // u).astype(int) + 10, 0, N + 59), np.clip(((xx - of[0]) // u).astype(int) + 10, 0, N + 59)]
    return oc, seg, u


def movel(R, im, x, y, w, h, ang, q, evita):
    """Um objeto com contorno, textura e sombra."""
    H = im.shape[0]
    t = R.choice(['ret', 'ret', 'ret', 'circ', 'elip', 'blob'])
    m = np.zeros((H, H), np.uint8)
    if t == 'ret':
        cv2.fillPoly(m, [cv2.boxPoints(((x, y), (w, h), ang)).astype(np.int32)], 255, cv2.LINE_AA)
    elif t == 'blob':
        n = 14
        a = np.arange(n) / n * 2 * np.pi
        r = min(w, h) / 2 * R.uniform(0.6, 1.2, n)
        cv2.fillPoly(m, [np.c_[x + np.cos(a) * r, y + np.sin(a) * r].astype(np.int32)], 255, cv2.LINE_AA)
    else:
        cv2.ellipse(m, (int(x), int(y)), (int(w / 2) + 1, int((w if t == 'circ' else h) / 2) + 1), ang, 0, 360, 255, -1, cv2.LINE_AA)
    r = int(max(w, h) * 0.8 + q * 0.4) + 3
    x0, x1, y0, y1 = max(0, int(x) - r), min(H, int(x) + r), max(0, int(y) - r), min(H, int(y) + r)
    if x1 - x0 < 3 or y1 - y0 < 3:
        return
    m = m[y0:y1, x0:x1].astype(np.float32) / 255 * (1 - evita[y0:y1, x0:x1])
    s = im[y0:y1, x0:x1]
    if R.random() < 0.7:
        d = R.integers(-3, 4, 2)
        s *= (1 - R.uniform(0.2, 0.7) * np.roll(suave(m, q * R.uniform(0.03, 0.15)), d, (0, 1)))[..., None]
    c = cor(R, 5 if R.random() < 0.35 else 40, 60 if R.random() < 0.3 else 240, 0.8)
    tx = textura(R, y1 - y0, x1 - x0, q * 0.6, c, R.choice(['liso', 'taboa', 'liso', 'piso']))
    s[:] = s * (1 - m[..., None]) + tx * m[..., None]
    if R.random() < 0.7:
        e = int(max(1, round(q * R.uniform(0.02, 0.05))))
        b = m - cv2.erode(m, np.ones((2 * e + 1,) * 2))
        s *= (1 - R.uniform(0.4, 1) * b)[..., None]
    if w > q * 0.7 and R.random() < 0.5:  # coisas em cima
        for _ in range(R.integers(1, 6)):
            px, py = x + R.uniform(-0.35, 0.35) * w, y + R.uniform(-0.35, 0.35) * h
            z = q * R.uniform(0.04, 0.15)
            cv2.rectangle(im, (int(px - z), int(py - z)), (int(px + z), int(py + z)), [float(k) for k in cor(R, 40, 250, 0.6)], -1)


def gerar(semente, S=512):
    R = np.random.default_rng(semente)
    gira = R.random() < 0.22
    H = int(S * 1.5) if gira else S
    q = float(np.exp(R.uniform(np.log(18), np.log(95))))
    esp = float(np.clip(q * R.uniform(0.09, 0.38), 3.5, 22))
    vazio = R.random() < 0.12
    estilo = R.choice(['preto', 'textura', 'contorno', 'bisel', 'planta', 'caverna', 'bloco'], p=[0.16, 0.2, 0.18, 0.24, 0.09, 0.07, 0.06])
    fora = R.choice(['preto', 'escuro', 'campo', 'rua', 'papel'], p=[0.3, 0.2, 0.25, 0.15, 0.1])
    if estilo == 'preto':
        fora = 'preto' if R.random() < 0.8 else 'escuro'
    if estilo == 'planta':
        fora = 'papel'
        if R.random() < 0.45:
            esp = float(np.clip(esp * 0.4, 2, 5))  # masmorra de traço fino
    Y = np.zeros((H, H), np.float32)
    V = np.zeros((H, H), np.float32)
    if fora == 'preto':
        im = np.zeros((H, H, 3), np.float32) + R.uniform(0, 14)
    elif fora == 'escuro':
        im = textura(R, H, H, q, cor(R, 8, 50, 0.4))
    elif fora == 'campo':
        im = textura(R, H, H, q, cor(R, 40, 190, 0.8), R.choice(['grama', 'liso', 'pedra']))
    elif fora == 'rua':
        im = textura(R, H, H, q, cor(R, 40, 140, 0.15), R.choice(['liso', 'piso']))
    else:
        im = (
            np.zeros((H, H, 3), np.float32) + cor(R, 8, 60, 0.6)
            if R.random() < 0.5
            else np.zeros((H, H, 3), np.float32) + cor(R, 170, 255, 0.4)
        )
        im *= 1 + 0.08 * (ruido(R, H, H, q)[..., None] - 0.5)
    zero = np.zeros((H, H), np.float32)
    # chão de fora: ruas, calçadas, faixas e linhas compridas que não são parede
    if fora in ('campo', 'rua') or vazio:
        for _ in range(R.integers(0, 4)):
            p = R.random((2, 2)) * H * 1.4 - 0.2 * H
            if R.random() < 0.8:
                p[1, R.integers(0, 2)] = p[0][0]
                p[1] = [p[0][0], R.random() * H * 1.2] if R.random() < 0.5 else [R.random() * H * 1.2, p[0][1]]
            L = q * R.uniform(0.8, 5)
            m = np.zeros((H, H), np.uint8)
            a, b = [tuple(int(k) for k in z) for z in p]
            cv2.line(m, a, b, 255, max(2, int(L)), cv2.LINE_AA)
            m = m.astype(np.float32)[..., None] / 255
            im = im * (1 - m) + textura(R, H, H, q, cor(R, 40, 200, 0.3)) * m
            if R.random() < 0.7:
                e = max(1, int(q * R.uniform(0.02, 0.06)))
                k = cv2.morphologyEx(m[..., 0], cv2.MORPH_GRADIENT, np.ones((2 * e + 1,) * 2))
                im *= (1 - R.uniform(0.2, 0.9) * k)[..., None]
        for _ in range(R.integers(0, 4)):
            L = q * R.uniform(0.25, 2)
            x0, y0 = (R.random(2) * 1.2 - 0.5) * H
            w, h = R.uniform(0.3, 1.5, 2) * H
            r = min(w, h) * R.uniform(0, 0.35)
            m = np.zeros((H, H), np.uint8)
            cv2.rectangle(m, (int(x0 + r), int(y0)), (int(x0 + w - r), int(y0 + h)), 255, -1)
            cv2.rectangle(m, (int(x0), int(y0 + r)), (int(x0 + w), int(y0 + h - r)), 255, -1)
            for cx, cy in ((x0 + r, y0 + r), (x0 + w - r, y0 + r), (x0 + r, y0 + h - r), (x0 + w - r, y0 + h - r)):
                cv2.circle(m, (int(cx), int(cy)), int(r), 255, -1)
            dd = cv2.distanceTransform(m, cv2.DIST_L2, 5)
            dentro = dd > L
            faixa = ((dd > 0) & ~dentro).astype(np.float32)[..., None]
            if R.random() < 0.6:
                im = np.where(dentro[..., None], textura(R, H, H, q, cor(R, 30, 170, 0.7), 'grama'), im)
            im = im * (1 - faixa) + textura(R, H, H, q, cor(R, 50, 170, 0.12), R.choice(['liso', 'piso'])) * faixa
            for z in (
                ([0, L] if R.random() < 0.8 else [])
                + ([L * R.uniform(0.1, 0.3)] if R.random() < 0.6 else [])
                + ([L * R.uniform(0.7, 0.9)] if R.random() < 0.4 else [])
            ):
                im[(dd > z) & (dd <= z + 1.3)] *= R.uniform(0.15, 0.7)
        for _ in range(R.integers(0, 3)):
            p = R.random(2) * H
            d = R.integers(0, 2)
            c = [float(z) for z in cor(R, 10, 220, 0.8)]
            for z in np.arange(0, H, q * R.uniform(1, 4)):
                a = (int(p[0]), int(z)) if d else (int(z), int(p[1]))
                b = (int(p[0]), int(z + q)) if d else (int(z + q), int(p[1]))
                cv2.line(im, a, b, c, max(1, int(q * 0.05)))
    salas = np.zeros((H, H), np.int32)
    seg = []
    if not vazio:
        if estilo == 'caverna' or R.random() < 0.05:
            n = ruido(R, H, H, q * R.uniform(2.5, 6), 3)
            chao = n > np.quantile(n, R.uniform(0.4, 0.7))
            k = np.ones((max(3, int(q * 0.5)),) * 2, np.uint8)
            chao = cv2.morphologyEx(cv2.morphologyEx(chao.astype(np.uint8), cv2.MORPH_OPEN, k), cv2.MORPH_CLOSE, k)
            salas = chao.astype(np.int32)
            if R.random() < 0.5:
                oc, sg, u = planta(R, H, q)
                salas = np.where(oc > 0, 1, salas)
            c = (salas > 0).astype(np.uint8)
            e = max(1, int(esp / 2))
            par = cv2.morphologyEx(c, cv2.MORPH_GRADIENT, np.ones((2 * e + 1,) * 2, np.uint8)).astype(np.float32)
            Y = par
            cav = True
        else:
            salas, seg, u = planta(R, H, q)
            cav = False
            if R.random() < 0.15:  # sala redonda
                for _ in range(R.integers(1, 3)):
                    r = q * R.uniform(1.5, 5)
                    c = R.random(2) * H
                    m = np.zeros((H, H), np.uint8)
                    cv2.circle(m, (int(c[0]), int(c[1])), int(r), 1, -1)
                    if (salas[m > 0] > 0).mean() < 0.05:
                        salas[m > 0] = salas.max() + 1
                        seg.append((('c', c[0], c[1], r), 0, 1))
        ids = np.unique(salas)
        ids = ids[ids > 0]
        comum = textura(R, H, H, q)
        lum = [0]
        for i in ids:
            m = salas == i
            if not m.any():
                continue
            ys, xs = np.where(m)
            y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            t = comum[y0:y1, x0:x1] if R.random() < 0.45 else textura(R, y1 - y0, x1 - x0, q)
            if estilo == 'planta':
                t = im[y0:y1, x0:x1] * 1
            s = im[y0:y1, x0:x1]
            mm = m[y0:y1, x0:x1]
            s[mm] = t[mm]
            lum.append(t.mean())
        chao = float(np.mean(lum))
    else:
        cav = False
        ids = []
    # paredes: máscara
    P = np.zeros((H, H), np.uint8)
    A = np.zeros((H, H), np.uint8)
    portas = []
    e = max(2, int(round(esp)))
    papel = estilo == 'planta'
    for s, a, b in seg:
        if s[0] == 'c':
            cv2.circle(P, (int(s[1]), int(s[2])), int(s[3]), 255, e, cv2.LINE_AA)
            continue
        x0, y0, x1, y1 = s
        c = np.hypot(x1 - x0, y1 - y0)
        d = np.array([x1 - x0, y1 - y0]) / max(c, 1e-6)
        p0 = np.array([x0, y0])
        z = d * (e / 2 - 0.5)
        cv2.line(P, tuple(int(round(k)) for k in p0 - z), tuple(int(round(k)) for k in np.array([x1, y1]) + z), 255, e)
        n = 0 if (a == 0 or b == 0) and R.random() < 0.55 else (1 if c < 6 * q else R.integers(1, 4))
        if R.random() < 0.08:
            n = 0
        for _ in range(n):
            L = q * R.uniform(0.6, 2.2)
            L = min(L, c - 2 * e)
            if L < max(6, 0.4 * q):
                continue
            t = R.uniform(e, c - L - e + 0.01)
            portas.append((p0 + d * t, p0 + d * (t + L), d, L))
    for a, b, d, L in portas:
        a2, b2 = a, b
        n = np.array([-d[1], d[0]])
        h = e / 2 + 1.5
        q4 = np.array([a2 + n * h, b2 + n * h, b2 - n * h, a2 - n * h])
        cv2.fillPoly(P, [np.round(q4).astype(np.int32)], 0)
        h = e / 2
        q4 = np.array([a2 + n * h, b2 + n * h, b2 - n * h, a2 - n * h])
        cv2.fillPoly(A, [np.round(q4).astype(np.int32)], 255)
    par = P.astype(np.float32) / 255
    if cav:
        par = np.maximum(par, Y)
    if not vazio:
        dentro = (salas > 0).astype(np.float32)
        # sombra e face da parede (perspectiva), antes dos móveis
        if R.random() < 0.65:
            im *= (1 - R.uniform(0.2, 0.75) * suave(par, q * R.uniform(0.05, 0.35)) * np.minimum(1, dentro + 0.6))[..., None]
        face = None
        if estilo in ('bisel', 'textura', 'preto') and R.random() < 0.4:
            k = max(2, int(q * R.uniform(0.08, 0.3)))
            f = np.minimum(1, cv2.dilate(par, cv2.getStructuringElement(cv2.MORPH_RECT, (2 * k + 1, 2 * k + 1))))
            f = f * (1 - par) * dentro
            c = cor(R, 25, 190, 0.6)
            im = im * (1 - f[..., None]) + textura(R, H, H, q * 0.5, c) * f[..., None]
            b = cv2.morphologyEx(f, cv2.MORPH_GRADIENT, np.ones((3, 3)))
            im *= (1 - R.uniform(0.1, 0.7) * b)[..., None]
        elif estilo in ('preto', 'bisel') and R.random() < 0.75 or R.random() < 0.12:
            k = max(2, int(q * R.uniform(0.12, 0.5)))
            dx = int(R.choice([0, 0, -1, 1]) * k * R.uniform(0, 1))
            dy = k * (1 if R.random() < 0.8 else -1)
            f = np.zeros((H, H), np.float32)
            for i in range(1, k + 1):
                f = np.maximum(f, np.roll(par, (round(dy * i / k), round(dx * i / k)), (0, 1)))
            face = f * (1 - par) * (dentro if fora == 'preto' else 1)
            c = cor(R, 20, 150, 0.5)
            tf = textura(R, H, H, q * 0.6, c)
            im = im * (1 - face[..., None]) + tf * face[..., None]
        if R.random() < 0.35:
            im *= (1 - R.uniform(0.3, 0.85) * np.minimum(1, 1.6 * suave(par, q * R.uniform(0.4, 0.9))))[..., None]
        # móveis
        ocup = par.copy()
        n = int(R.uniform(0, 0.35) * (dentro.sum() / q / q) * 0.6)
        n = min(n, 45)
        ys, xs = np.where(dentro > 0)
        dist = cv2.distanceTransform((par < 0.5).astype(np.uint8), cv2.DIST_L2, 5)
        for _ in range(n if len(ys) else 0):
            i = R.integers(len(ys))
            x, y = float(xs[i]), float(ys[i])
            w = q * R.uniform(0.3, 1.4)
            h = q * R.uniform(0.3, 1)
            if R.random() < 0.25:
                w = q * R.uniform(1.5, 5)
                h = q * R.uniform(0.1, 0.9)
            if R.random() < 0.5:
                w, h = h, w
            if R.random() < 0.5:  # encosta na parede
                for _ in range(6):
                    if dist[int(np.clip(y, 0, H - 1)), int(np.clip(x, 0, H - 1))] < min(w, h) / 2 + 2:
                        break
                    gx = dist[int(np.clip(y, 1, H - 2)), int(np.clip(x, 1, H - 2)) + np.array([-1, 1])]
                    gy = dist[int(np.clip(y, 1, H - 2)) + np.array([-1, 1]), int(np.clip(x, 1, H - 2))]
                    g = np.array([gx[1] - gx[0], gy[1] - gy[0]])
                    g = g / (np.hypot(*g) + 1e-6)
                    dd = max(1, dist[int(np.clip(y, 0, H - 1)), int(np.clip(x, 0, H - 1))] - min(w, h) / 2)
                    x -= g[0] * dd
                    y -= g[1] * dd
            movel(R, im, x, y, w, h, 0 if R.random() < 0.7 else R.uniform(0, 180), q, par)
        # a parede
        if papel:
            escuro = im.mean() < 110
            c = cor(R, 170, 255, 0.6) if escuro else cor(R, 0, 90, 0.7)
            if R.random() < 0.5:
                b = cv2.morphologyEx(par, cv2.MORPH_GRADIENT, np.ones((3, 3)))
                alfa = np.maximum(b, ((np.add(*np.mgrid[:H, :H]) % max(4, int(q * 0.15))) < 1.5) * par * (R.random() < 0.6))
            else:
                alfa = par
            im = im * (1 - alfa[..., None]) + c * alfa[..., None]
            if R.random() < 0.5:  # hachura no lado de fora
                hz = (
                    ((np.add(*np.mgrid[:H, :H]) % max(4, int(q * 0.18))) < 1.3)
                    * (salas == 0)
                    * (cv2.dilate(par, np.ones((int(q) * 2 + 1,) * 2)) if R.random() < 0.5 else 1)
                )
                im = im * (1 - hz[..., None] * 0.7) + c * hz[..., None] * 0.7
        else:
            if estilo == 'preto':
                tx = np.zeros((H, H, 3), np.float32) + R.uniform(0, 16)
            else:
                for _ in range(8):
                    c = cor(R, 12, 235, 0.45)
                    if abs(c.mean() - chao) > 18:
                        break
                if R.random() < 0.25:
                    c = cor(R, 14, 55, 0.4)
                tx = textura(R, H, H, q * R.uniform(0.3, 1), c, R.choice(['liso', 'piso', 'pedra', 'taboa', 'liso']))
            if estilo == 'bisel':
                dd = cv2.distanceTransform((par > 0.5).astype(np.uint8), cv2.DIST_L2, 5)
                r = dd / max(1, e / 2)
                tx = tx * (1 + R.uniform(-0.6, 0.6) * (r - 0.5))[..., None]
                if R.random() < 0.6:
                    tx[(dd > e * 0.22) & (dd < e * 0.22 + 1.2)] *= R.uniform(0.3, 0.7)
            im = im * (1 - par[..., None]) + tx * par[..., None]
            if estilo in ('contorno', 'textura', 'bloco') and (estilo != 'textura' or R.random() < 0.4):
                o = max(1, int(round(esp * R.uniform(0.08, 0.2))))
                b = par - cv2.erode(par, np.ones((2 * o + 1,) * 2) if o > 1 else np.ones((3, 3)))
                im *= (1 - R.uniform(0.6, 1) * b)[..., None]
            # janelas: continuam sendo parede
            for s, a, b in seg:
                if s[0] != 'c' and (a == 0 or b == 0) and R.random() < 0.3 and estilo != 'preto':
                    x0, y0, x1, y1 = s
                    t = R.uniform(0.15, 0.7)
                    L = q * R.uniform(0.7, 1.6)
                    c = np.hypot(x1 - x0, y1 - y0)
                    d = np.array([x1 - x0, y1 - y0]) / max(c, 1e-6)
                    p = np.array([x0, y0]) + d * c * t
                    pp = p + d * min(L, c * 0.25)
                    if (
                        A[int(np.clip(p[1], 0, H - 1)), int(np.clip(p[0], 0, H - 1))]
                        or A[int(np.clip(pp[1], 0, H - 1)), int(np.clip(pp[0], 0, H - 1))]
                    ):
                        continue
                    g = cor(R, 60, 240, 0.4)
                    cv2.line(im, tuple(p.astype(int)), tuple(pp.astype(int)), [float(k) for k in g], max(1, int(e * R.uniform(0.3, 0.9))))
                    cv2.line(im, tuple(p.astype(int)), tuple(pp.astype(int)), [float(k) for k in g * 0.4], 1)
            if estilo in ('textura', 'contorno') and R.random() < 0.4:  # pilares nos cantos
                z = e * R.uniform(0.6, 0.9)
                c = cor(R, 30, 230, 0.3)
                for s, a, b in seg:
                    if s[0] != 'c':
                        for x, y in ((s[0], s[1]), (s[2], s[3])):
                            if R.random() < 0.8:
                                cv2.rectangle(im, (int(x - z), int(y - z)), (int(x + z), int(y + z)), [float(k) for k in c], -1)
                                cv2.rectangle(im, (int(x - z), int(y - z)), (int(x + z), int(y + z)), [float(k) for k in c * 0.3], 1)
                                cv2.rectangle(P, (int(x - z), int(y - z)), (int(x + z), int(y + z)), 255, -1)
                par = np.maximum(par, P.astype(np.float32) / 255)
        # folhas de porta
        jeito = R.random()
        for a, b, d, L in portas:
            if jeito < 0.45 or R.random() < 0.3:
                continue
            c = [float(k) for k in cor(R, 30, 200, 0.7)]
            g = max(1, int(e * R.uniform(0.25, 0.8)))
            if R.random() < 0.7:
                cv2.line(im, tuple(a.astype(int)), tuple(b.astype(int)), c, g)
                cv2.line(im, tuple(a.astype(int)), tuple(b.astype(int)), [k * 0.4 for k in c], 1)
            else:
                n = np.array([-d[1], d[0]]) * (1 if R.random() < 0.5 else -1)
                f = a + n * L
                cv2.line(im, tuple(a.astype(int)), tuple(f.astype(int)), c, g)
                if papel:
                    cv2.ellipse(im, tuple(a.astype(int)), (int(L), int(L)), 0, 0, 360, c, 1) if R.random() < 0.2 else None
        Y = par
        V = A.astype(np.float32) / 255 * (1 - par)
    if papel and not vazio:  # árvores e móveis só de traço, e a hachura solta em volta
        esc2 = im.mean() < 110
        ln = [float(k) for k in (cor(R, 170, 255, 0.4) if esc2 else cor(R, 0, 110, 0.6))]
        im = np.clip(im, 0, 255).astype(np.uint8).copy()
        for _ in range(R.integers(0, 22)):
            x, y = R.random(2) * H
            r = q * R.uniform(0.25, 1)
            n = int(R.integers(9, 40))
            a = np.arange(n) / n * 2 * np.pi
            z = r * R.uniform(0.8, 1.12, n)
            p = np.c_[x + np.cos(a) * z, y + np.sin(a) * z].astype(np.int32)
            if R.random() < 0.5:
                p = cv2.boxPoints(((x, y), (r * 2, r * R.uniform(0.4, 2)), float(R.choice([0, 0, 90, R.uniform(0, 90)])))).astype(np.int32)
            if (Y[np.clip(p[:, 1], 0, H - 1), np.clip(p[:, 0], 0, H - 1)] > 0.5).any():
                continue
            if R.random() < 0.25:
                cv2.fillPoly(im, [p], ln)
            cv2.polylines(im, [p], True, ln, int(R.integers(1, 3)), cv2.LINE_AA)
        im = im.astype(np.float32)
    # mato, árvores e postes do lado de fora
    livre = (salas == 0) & (Y < 0.1)
    if (fora in ('campo', 'rua') or vazio) and livre.any():
        ys, xs = np.where(livre)
        bl = (salas > 0).astype(np.float32)
        for _ in range(R.integers(0, 26)):
            i = R.integers(len(ys))
            x, y = xs[i], ys[i]
            r = q * R.uniform(0.2, 1.6)
            c = cor(R, 20, 150, 0.8)
            for _ in range(R.integers(1, 9)):
                p = (int(x + R.normal() * r * 0.6), int(y + R.normal() * r * 0.6))
                z = int(max(2, r * R.uniform(0.25, 0.6)))
                k = c * R.uniform(0.6, 1.4)
                m = np.zeros((H, H), np.uint8)
                cv2.circle(m, p, z, 255, -1, cv2.LINE_AA)
                m = (m.astype(np.float32) / 255 * (1 - bl) * (1 - Y))[..., None]
                im = im * (1 - m) + k * m
                if R.random() < 0.6:
                    cv2.circle(im, p, z, [float(w) for w in k * 0.35], 1)
        for _ in range(R.integers(0, 8)):
            i = R.integers(len(ys))
            movel(
                R,
                im,
                float(xs[i]),
                float(ys[i]),
                q * R.uniform(0.2, 4),
                q * R.uniform(0.07, 1.5),
                0 if R.random() < 0.6 else R.uniform(0, 180),
                q,
                np.maximum(bl, Y),
            )
    # luz
    if not papel:
        if R.random() < 0.6:
            L = ruido(R, H, H, q * R.uniform(3, 9), 1)
            im *= (R.uniform(0.25, 0.8) + R.uniform(0.4, 1.1) * L)[..., None]
        for _ in range(R.integers(0, 6) if R.random() < 0.5 else 0):
            c = R.random(2) * H
            yy, xx = np.mgrid[:H, :H]
            g = np.exp(-((xx - c[0]) ** 2 + (yy - c[1]) ** 2) / (2 * (q * R.uniform(0.8, 4)) ** 2))
            im = im * (1 + R.uniform(0.3, 1.4) * g[..., None] * np.array([1, 0.9, 0.7]))
        im *= R.uniform(0.45, 1.2)
    g = R.random()
    if g < 0.55:  # grade
        o = R.random(2) * q
        c = cor(R, 0, 255, 0.1)
        al = R.uniform(0.08, 0.6)
        G = np.zeros((H, H), np.float32)
        z = 1 if R.random() < 0.7 else 2
        for k in np.arange(o[0], H, q):
            G[:, int(k) : int(k) + z] = 1
        for k in np.arange(o[1], H, q):
            G[int(k) : int(k) + z, :] = 1
        if R.random() < 0.3:
            G *= (np.add(*np.mgrid[:H, :H]) // 3) % 2
        im = im * (1 - al * G[..., None]) + c * al * G[..., None]
    if papel and R.random() < 0.7 or R.random() < 0.08:
        im = np.clip(im, 0, 255).astype(np.uint8).copy()
        for _ in range(R.integers(1, 7)):
            cv2.putText(
                im,
                ''.join(chr(R.integers(97, 123)) for _ in range(R.integers(3, 12))),
                (int(R.random() * H), int(R.random() * H)),
                int(R.integers(0, 8)),
                R.uniform(0.3, 1.1),
                [float(k) for k in cor(R, 0, 255, 0.5)],
                int(R.integers(1, 3)),
                cv2.LINE_AA,
            )
    im = np.clip(im, 0, 255).astype(np.float32)
    if gira:
        M = cv2.getRotationMatrix2D((H / 2, H / 2), R.uniform(0, 360), R.uniform(1.0, 1.1))
        M[:, 2] += S / 2 - H / 2
        im, Y, V = [
            cv2.warpAffine(z.astype(np.float32), M, (S, S), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) for z in (im, Y, V)
        ]
    if R.random() < 0.5:
        im = suave(im, R.uniform(0.3, 0.9))
    im = np.clip(im * R.uniform(0.85, 1.1) + R.uniform(-6, 10), 0, 255)
    im = np.clip(im + R.normal(0, R.uniform(0, 3), im.shape), 0, 255).astype(np.uint8)
    if R.random() < 0.6:
        im = cv2.imdecode(cv2.imencode('.jpg', im, [1, int(R.integers(45, 95))])[1], 1)
    return im, np.uint8(np.clip(Y, 0, 1) * 255), np.uint8(np.clip(V, 0, 1) * 255)


def tentar(semente):
    try:
        return np.dstack(gerar(semente))
    except cv2.error as erro:
        print(semente, erro)


def ver(semente):
    quadros = []
    for i in range(24):
        a, y, v = gerar(semente + i)
        if i % 2:
            a = a.copy()
            a[y > 127] = (255, 0, 255)
            a[v > 127] = (0, 255, 255)
        quadros.append(cv2.resize(a, (326, 326), interpolation=cv2.INTER_AREA))
    cv2.imwrite('amostra.png', np.vstack([np.hstack(quadros[k : k + 6]) for k in range(0, 24, 6)])[..., ::-1])


if __name__ == '__main__':
    if sys.argv[1] == 'ver':
        ver(int(sys.argv[2]))
    else:
        inicio, quantos = int(sys.argv[3]), int(sys.argv[4])
        with Pool() as p:
            np.save(sys.argv[2], np.stack([m for m in p.imap(tentar, range(inicio, inicio + quantos), 8) if m is not None]))
