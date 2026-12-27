# Grava os números da rede em 8 bits, na ordem em que reconhecer.ts os lê.
import sys
import numpy as np
import torch
from rede import Rede

net = Rede()
net.load_state_dict(torch.load(sys.argv[1]))
net.eval()
out = bytearray()


def poe(w, b):
    w = w.detach().numpy()
    o = w.shape[0]
    w = w.reshape(o, -1)
    s = np.abs(w).max(1) / 127 + 1e-12
    out.extend(s.astype('<f4').tobytes() + np.asarray(b.detach().numpy(), '<f4').tobytes())
    q = np.round(w / s[:, None]).astype(np.int8).tobytes()
    out.extend(q + b'\0' * (-len(q) % 4))


def c(m):
    k = m.b.weight / torch.sqrt(m.b.running_var + m.b.eps)
    poe(m.c.weight * k.view(-1, 1, 1, 1), m.b.bias - m.b.running_mean * k)


def b(m):
    c(m.d)
    c(m.p)


c(net.stem)
[c(m) for m in net.e1]
for d, bl in zip(net.d, net.b):
    b(d)
    [b(m) for m in bl]
for u, f in zip(net.u, net.f):
    c(u)
    b(f)
poe(net.o.weight, net.o.bias)
open(sys.argv[2], 'wb').write(out)
print(len(out))
