# A forma da rede. A mesma conta, sem bibliotecas, está em src/lib/mesa/reconhecer.ts.
import torch, torch.nn as nn, torch.nn.functional as F


class C(nn.Module):  # conv + bn + relu
    def __init__(s, a, b, k=1, st=1, g=1, r=True):
        super().__init__()
        s.c = nn.Conv2d(a, b, k, st, k // 2, groups=g, bias=False)
        s.b = nn.BatchNorm2d(b)
        s.r = r

    def forward(s, x):
        x = s.b(s.c(x))
        return F.relu(x) if s.r else x


class B(nn.Module):  # residual: dw + pw
    def __init__(s, n, k):
        super().__init__()
        s.d = C(n, n, k, 1, n, False)
        s.p = C(n, n)

    def forward(s, x):
        return x + s.p(s.d(x))


class D(nn.Module):  # desce
    def __init__(s, a, b):
        super().__init__()
        s.d = C(a, a, 3, 2, a, False)
        s.p = C(a, b)

    def forward(s, x):
        return s.p(s.d(x))


class Rede(nn.Module):
    def __init__(s, n=(16, 24, 40, 64, 96, 128)):
        super().__init__()
        s.stem = C(3, n[0], 3, 2)
        s.e1 = nn.Sequential(C(n[0], n[0], 3, 1, n[0], False), C(n[0], n[1]))
        s.d = nn.ModuleList([D(n[i], n[i + 1]) for i in range(1, 5)])
        s.b = nn.ModuleList(
            [nn.Sequential(*[B(n[i + 1], k) for _ in range(q)]) for i, k, q in ((1, 3, 2), (2, 5, 2), (3, 5, 3), (4, 5, 3))]
        )
        s.u = nn.ModuleList([C(n[i + 1], n[i], 1, 1, 1, False) for i in (4, 3, 2, 1)])
        s.f = nn.ModuleList([B(n[i], k) for i, k in ((4, 5), (3, 5), (2, 3), (1, 3))])
        s.o = nn.Conv2d(n[1], 8, 3, 1, 1)

    def forward(s, x):
        x = s.e1(s.stem(x))
        sk = [x]
        for d, b in zip(s.d, s.b):
            x = b(d(x))
            sk.append(x)
        for i, (u, f) in enumerate(zip(s.u, s.f)):
            y = sk[3 - i]
            x = f(y + F.interpolate(u(x), scale_factor=2, mode='nearest'))
        return F.pixel_shuffle(s.o(x), 2)
