# Reconhecedor de paredes (névoa automática)

A névoa automática da mesa usa uma rede neural pequena (184 mil números, arquivo de 200 KB) que roda no
aparelho do mestre. Os números ficam em `src/lib/mesa/reconhecedor.bin`; a conta, em `src/lib/mesa/reconhecer.ts`.
Esta pasta só serve para treinar de novo: o site não usa nada daqui.

**Só mapas inventados.** `gerar.py` desenha mapas de batalha com a resposta certa (parede e passagem de cada
ponto). Nenhum mapa de terceiros, nem do grupo, entra no treino ou no repositório; mapas de verdade servem só
para medir o acerto, fora do git.

## Treinar

Precisa de Python com PyTorch, OpenCV e NumPy (sem placa de vídeo, 4 núcleos: cerca de 1 h 30 min no total).

```
python gerar.py ver 100                       # amostra.png: 24 mapas, metade com a resposta pintada
python gerar.py lote dados/a.npy 1000000 1600 # 1600 mapas por arquivo (2 GB cada); os do site usaram 6 arquivos
python treinar.py dados rede.pt 60            # minutos de treino; um 4º argumento continua de uma rede salva
python exportar.py rede.pt ../../src/lib/mesa/reconhecedor.bin
npx vitest run src/lib/mesa/reconhecer.test.ts
```

Mais treino nem sempre é melhor: nos mapas inventados o erro continua caindo, mas nos de verdade a rede começa a
deixar passar paredes. A do site é a do meio do segundo treino (uns 40 minutos ao todo), escolhida em mapas de
verdade guardados fora do git. Em 17 deles, com o ajuste padrão, achou 95% das paredes, e 73% do que marcou era
parede; o resto é quase sempre meio-fio, móvel encostado ou desenho do piso.

Se mudar a forma da rede em `rede.py`, mude também `CANAIS`, `DESCE` e `SOBE` em `reconhecer.ts`.

## Melhorar num estilo de mapa em que ela erra

Acrescente esse estilo ao desenho de `gerar.py` (cor da parede, sombra, face, o que confunde) e treine de novo.
Foi assim com as calçadas e com as paredes escuras de face clara.
