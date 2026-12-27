# Treina a rede com os mapas de gerar.py. Uso: ver LEIA-ME.md.
import copy, glob, sys, time
import numpy as np
import torch
import torch.nn.functional as F
from rede import Rede

pasta, saida, mins = sys.argv[1], sys.argv[2], float(sys.argv[3])
ini = sys.argv[4] if len(sys.argv) > 4 else None
lr = 4e-3
R = np.random.default_rng(int(time.time()))
X = [np.load(f, mmap_mode='r') for f in sorted(glob.glob(pasta + '/*.npy'))]
N = [len(x) for x in X]
print(N, flush=True)
net = Rede()
if ini:
    net.load_state_dict(torch.load(ini))
net = net.to(memory_format=torch.channels_last)
ema = copy.deepcopy(net)
print(sum(p.numel() for p in net.parameters()))
opt = torch.optim.AdamW(net.parameters(), lr, weight_decay=1e-3)
t0 = time.time()
it = 0
S = 0
prox = t0 + 240
while time.time() - t0 < mins * 60:
    f = (time.time() - t0) / (mins * 60)
    for g in opt.param_groups:
        g['lr'] = lr * min(1, (it + 1) / 200) * (0.5 * (1 + np.cos(np.pi * f)) + 0.01)
    bt = []
    for _ in range(8):
        k = R.choice(len(X), p=np.array(N) / sum(N))
        a = np.array(X[k][R.integers(N[k])])
        z = R.integers(0, 512 - 384 + 1, 2)
        a = a[z[0] : z[0] + 384, z[1] : z[1] + 384]
        a = np.rot90(a, R.integers(4))
        a = a[::-1] if R.random() < 0.5 else a
        a = a.copy()
        im = a[..., :3].astype(np.float32)[..., R.permutation(3)] if R.random() < 0.5 else a[..., :3].astype(np.float32)
        if R.random() < 0.5:
            im = 255 * (im / 255) ** R.uniform(0.6, 1.5)
        if R.random() < 0.05:
            im = 255 - im
        bt.append(np.dstack([im / 127.5 - 1, a[..., 3:] / 255.0]))
    b = torch.from_numpy(np.stack(bt).astype(np.float32)).permute(0, 3, 1, 2).contiguous(memory_format=torch.channels_last)
    x, y = b[:, :3], b[:, 3:]
    net.train()
    o = net(x)
    w = torch.tensor([3.0, 3.0]).view(1, 2, 1, 1)
    l = F.binary_cross_entropy_with_logits(o, y, pos_weight=w)
    p = torch.sigmoid(o)
    d = 1 - (2 * (p * y).sum((0, 2, 3)) + 50) / ((p + y).sum((0, 2, 3)) + 50)
    L = l + (d * torch.tensor([1.0, 0.5])).sum()
    opt.zero_grad()
    L.backward()
    torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0)
    opt.step()
    it += 1
    S += float(L.detach())
    with torch.no_grad():
        k = min(0.998, it / (it + 20))
        for u, v in zip(ema.state_dict().values(), net.state_dict().values()):
            if u.dtype.is_floating_point:
                u.mul_(k).add_(v, alpha=1 - k)
            else:
                u.copy_(v)
    if it % 100 == 0:
        print(it, int(time.time() - t0), round(S / 100, 4), flush=True)
        S = 0
        if time.time() > prox:
            prox = time.time() + 240
            torch.save(ema.state_dict(), saida)
torch.save(ema.state_dict(), saida)
