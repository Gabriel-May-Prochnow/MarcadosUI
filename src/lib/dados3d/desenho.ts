// Desenha os dados com WebGL, sem biblioteca: a forma vem de `solidos.ts` e o material é calculado na
// placa de vídeo a partir das três cores, do acabamento e das imagens próprias de cada aparência.

import { figura } from './figuras'
import { ACABAMENTOS, type Pele } from './peles'
import { escalar, menos, NUMERACOES, soma, solido, tamanho, unitario, vetorial, vezes, type Matriz, type Numeracao, type Vetor } from './solidos'

export interface DadoNaTela {
  numeracao: Numeracao
  lugar: Vetor
  giro: Matriz
  pele: Pele
  /** 0 a 1: some aos poucos. */
  alfa: number
  /** 0 a 1: apagado, por não valer na rolagem. */
  apagado: number
  /** 0 a 1: contorno claro, por ser o que vale entre vários. */
  brilho: number
  /** Posição do resultado na numeração, para apagar os outros números (0 a 1): no d4 aparecem três de uma vez. */
  so?: { face: number; quanto: number }
}

export interface Camera {
  /** Metade da largura e da altura do que se vê, na altura do chão. */
  x: number
  y: number
  /** Distância até o chão: quanto menor, mais fundo parece. */
  longe: number
}

const COLUNAS = 8
const LINHAS = 4
const CELULA = 128
const ROTULOS = [...Array.from({ length: 21 }, (_, i) => String(i)), ...Array.from({ length: 10 }, (_, i) => `${i}0`).filter((r) => r !== '10' && r !== '20')]
/** Lado do número em relação ao raio de dentro da face. */
const LETRA: Record<string, number> = { d4: 1.15, d6: 1.75, d8: 1.75, d10: 1.65, dezena: 1.65, d12: 1.75, d20: 1.95, d2: 1.75, d3: 1.75 }

const VERTICE = `#version 300 es
layout(location=0) in vec3 ponto;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 quina;
layout(location=3) in vec4 marca; // u, v, célula, distância até a borda da face
uniform mat3 giro;
uniform vec3 lugar;
uniform vec3 camera;
out vec3 dentro, mundo, n, q;
out vec3 uvd;
flat out float celula;
void main() {
  dentro = ponto;
  mundo = giro * ponto + lugar;
  n = giro * normal;
  q = giro * quina;
  uvd = marca.xyw;
  celula = marca.z;
  float w = camera.z - mundo.z;
  float perto = 1.0, fim = camera.z + 3.0;
  gl_Position = vec4(mundo.x * camera.z / camera.x, mundo.y * camera.z / camera.y, (w * (fim + perto) - 2.0 * fim * perto) / (fim - perto), w);
}`

const FRAGMENTO = `#version 300 es
precision highp float;
in vec3 dentro, mundo, n, q;
in vec3 uvd;
flat in float celula;
uniform vec3 lugar, camera, cheio, detalhe, numero;
uniform int tipo;
uniform float alfa, apagado, brilho, certo, so;
uniform sampler2D letras, imagem, um, vinte;
uniform int modo; // 0 = sem imagem, 1 = em cada face, 2 = no dado inteiro
uniform bool temUm, temVinte;
out vec4 cor;

float acaso(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float ruido(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(acaso(i), acaso(i + vec3(1,0,0)), f.x), mix(acaso(i + vec3(0,1,0)), acaso(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(acaso(i + vec3(0,0,1)), acaso(i + vec3(1,0,1)), f.x), mix(acaso(i + vec3(0,1,1)), acaso(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float nuvem(vec3 p) { return ruido(p) * .55 + ruido(p * 2.1 + 7.0) * .3 + ruido(p * 4.3 + 19.0) * .15; }
// Uma sala inventada, para ter o que refletir: teto claro, uma janela e chão escuro.
float sala(vec3 r) {
  float s = mix(.12, .62, smoothstep(-.3, 1.0, r.z));
  s += .95 * smoothstep(.80, .93, dot(r, normalize(vec3(-.5, .6, .75))));
  s += .35 * smoothstep(.75, .95, dot(r, normalize(vec3(.8, -.2, .55))));
  return s;
}
float letra(vec2 uv) {
  if (uv.x < 0.02 || uv.y < 0.02 || uv.x > 0.98 || uv.y > 0.98) return 0.0;
  vec2 canto = vec2(mod(celula, ${COLUNAS}.0), floor(celula / ${COLUNAS}.0));
  return texture(letras, (canto + vec2(uv.x, 1.0 - uv.y)) / vec2(${COLUNAS}.0, ${LINHAS}.0)).r;
}
void main() {
  float borda = 1.0 - smoothstep(0.0, 0.085, uvd.z);
  vec3 N = normalize(mix(normalize(n), normalize(q), borda * .85));
  vec3 V = normalize(vec3(0.0, 0.0, camera.z) - mundo);
  vec3 L = normalize(vec3(-.45, .6, .85));
  vec3 R = reflect(-V, N);
  float luz = max(dot(N, L), 0.0), frente = max(dot(N, V), 0.0);
  float beira = pow(1.0 - frente, 3.0);
  float ponto = pow(max(dot(R, L), 0.0), 60.0);
  float difusa = .34 + .78 * luz;
  float vale = abs(celula - certo) < .5 ? 1.0 : 1.0 - so * .85;
  float m = letra(uvd.xy) * vale;
  // Número em baixo-relevo: uma sombra fina do lado da luz.
  float fundo = clamp(m - letra(uvd.xy + vec2(.018, -.018)) * vale, 0.0, 1.0);
  // Imagem no lugar do 1 ou do 20.
  vec4 simbolo = vec4(0.0);
  bool trocado = (temUm && abs(celula - 1.0) < .5) || (temVinte && abs(celula - 20.0) < .5);
  if (trocado) {
    vec2 s = vec2(uvd.x - .5, .5 - uvd.y) * .92 + .5;
    vec4 a = texture(um, s), b = texture(vinte, s);
    if (min(s.x, s.y) > 0.0 && max(s.x, s.y) < 1.0) simbolo = (celula < 2.0 ? a : b) * vale;
    m = fundo = 0.0;
  }
  // Imagem que cobre o dado: entra no lugar das cores, e o material continua valendo por cima dela.
  vec3 corpo = cheio, veio = detalhe;
  if (modo > 0) {
    vec2 onde = modo == 1 ? vec2(uvd.x - .5, .38 - uvd.y) * .47 : vec2(dentro.x, -dentro.y) * .42;
    corpo = texture(imagem, onde + .5).rgb;
    float volta = max(max(letra(uvd.xy + vec2(.03, 0.0)), letra(uvd.xy - vec2(.03, 0.0))), max(letra(uvd.xy + vec2(0.0, .03)), letra(uvd.xy - vec2(0.0, .03))));
    // Contorno escuro no número claro e claro no escuro, para dar para ler em qualquer imagem.
    if (!trocado) corpo = mix(corpo, vec3(dot(numero, vec3(.3, .59, .11)) > .45 ? .03 : .95), volta * vale * .8);
    if (tipo != 4) veio = tipo == 2 ? corpo * .4 : corpo;
  }
  float ruga = nuvem(dentro * 2.3 + 5.0);
  vec3 c;
  if (tipo == 1) { // mármore
    float t = 1.0 - abs(sin(dentro.x * 2.6 + dentro.y * 3.4 + dentro.z * 1.7 + ruga * 8.0));
    c = mix(corpo, veio, smoothstep(.45, 1.0, t) * .8);
    c *= .9 + .25 * ruga;
    c = mix(c, numero, m) * difusa + sala(R) * (.09 + .5 * beira) + ponto * .5;
  } else if (tipo == 2) { // metal
    float risco = ruido(vec3(dentro.xy * 5.0, dentro.z * 60.0)) * .1;
    // Faces um pouco abauladas: o reflexo corre por elas em vez de pintar cada uma de uma cor só.
    vec3 Rm = reflect(-V, normalize(N + .55 * normalize(mundo - lugar)));
    float s = sala(normalize(Rm + risco * .6));
    float faixa = smoothstep(.12, .0, abs(dot(Rm, normalize(vec3(.35, .75, -.1))) - .32));
    vec3 lisa = mix(veio, corpo, clamp(s * 1.25, 0.0, 1.0)) * (.72 + .55 * s) + (borda * .35 + faixa * .3) * corpo + vec3(.35) * smoothstep(1.1, 1.6, s);
    c = mix(lisa, numero * (.6 + .4 * difusa), m) + ponto * .6 * (1.0 - m);
  } else if (tipo == 3) { // cristal
    vec3 T = refract(-V, N, .68);
    float dentroDele = nuvem(dentro * 1.6 + T * 1.7);
    float faixa = smoothstep(.55, .75, dentroDele) * .5 + pow(max(dot(-T, L), 0.0), 3.0) * .35;
    c = mix(corpo * .55, corpo * 1.1, dentroDele * 1.3) + veio * faixa * .55;
    c = mix(c * (.65 + .5 * luz), numero * (.75 + .3 * luz), m) + sala(R) * (.13 + .8 * beira) + borda * veio * .22 + ponto * .8;
  } else if (tipo == 4) { // neon
    float traco = 1.0 - smoothstep(.02, .06, uvd.z);
    float halo = exp(-uvd.z * 9.0);
    c = corpo * (difusa + .1) + sala(R) * .1 + ponto * .3;
    c += veio * (traco * .95 + halo * .4);
    c = mix(c, numero * 1.15, m);
  } else if (tipo == 5) { // pedra
    float grao = ruido(dentro * 26.0) * .16 + ruga * .5;
    c = mix(corpo, veio, smoothstep(.25, .75, grao)) * (.92 + .16 * ruido(dentro * 14.0));
    c = mix(c, numero, m * .94) * (difusa + .06);
  } else { // resina
    c = mix(corpo, veio, smoothstep(.35, .7, ruga) * .45);
    c = mix(c, numero, m) * difusa + sala(R) * (.08 + .45 * beira) + ponto * .55;
  }
  c = c * (1.0 - simbolo.a) + simbolo.rgb * (difusa + .2);
  if (tipo != 4) c *= 1.0 - fundo * .4;
  c += brilho * (vec3(1.0, .93, .75) * (beira * .35 + borda * .32));
  c = mix(c, vec3(dot(c, vec3(.3, .59, .11))) * .55, apagado * .75);
  float a = alfa * (1.0 - apagado * .5);
  cor = vec4(clamp(c, 0.0, 1.0) * a, a);
}`

const VERTICE_SOMBRA = `#version 300 es
layout(location=0) in vec2 canto;
uniform vec4 onde; // x, y, raio
uniform vec3 camera;
out vec2 c;
void main() { c = canto; gl_Position = vec4((onde.xy + canto * onde.z) / camera.xy, 0.0, 1.0); }`
const FRAGMENTO_SOMBRA = `#version 300 es
precision mediump float;
in vec2 c;
uniform float forca;
out vec4 cor;
void main() { cor = vec4(0.0, 0.0, 0.0, forca * smoothstep(1.0, .35, length(c))); }`

function programa(gl: WebGL2RenderingContext, v: string, f: string) {
  const p = gl.createProgram()
  for (const [tipo, fonte] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
    const s = gl.createShader(tipo)!
    gl.shaderSource(s, fonte)
    gl.compileShader(s)
    gl.attachShader(p, s)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
    const motivo = gl.getAttachedShaders(p)?.map((s) => gl.getShaderInfoLog(s)).join('\n')
    throw new Error(`Dados 3D: ${motivo || gl.getProgramInfoLog(p)}`)
  }
  const campos = new Map<string, WebGLUniformLocation | null>()
  return {
    usar: () => gl.useProgram(p),
    campo: (nome: string) => {
      if (!campos.has(nome)) campos.set(nome, gl.getUniformLocation(p, nome))
      return campos.get(nome)!
    },
  }
}

/** Triângulos de uma numeração: cada face aberta em leque, com o número e a distância até a borda. */
function malha(numeracao: Numeracao): Float32Array<ArrayBuffer> {
  const { forma, rotulos } = NUMERACOES[numeracao]
  const s = solido(forma)
  const saida: number[] = []
  s.faces.forEach((f, qual) => {
    const n = f.cantos.length
    const lados = f.cantos.map((c, i) => {
      const d = f.cantos[(i + 1) % n]
      const eixo = unitario(menos(d, c))
      const meio = vezes(soma(c, d), 0.5)
      const vizinha = s.faces.find((o) => o !== f && [c, d].every((v) => Math.abs(escalar(o.normal, menos(v, o.centro))) < 1e-6))!
      return { meio, longe: tamanho(vetorial(menos(f.centro, c), eixo)), quina: unitario(soma(f.normal, vizinha.normal)) }
    })
    const raio = Math.min(...lados.map((l) => l.longe))
    const lado = raio * LETRA[numeracao]
    // Visto de cima, o lado do d4 aparece bem inclinado: o número esticado parece normal.
    const esticar = forma === 'd4' ? 1.9 : 1
    /** Onde fica e para onde aponta o número lido deste canto (no d4, um por ponta). */
    const numeroDe = (canto: number) => {
      if (forma !== 'd4') return { rotulo: rotulos[qual], centro: f.centro, alto: f.altos[0] }
      const ponta = f.cantos[canto]
      const oposta = s.faces.findIndex((o) => !o.cantos.includes(ponta) && o.cantos.every((c) => tamanho(menos(c, ponta)) > 1e-6))
      return { rotulo: rotulos[oposta], centro: soma(f.centro, vezes(f.altos[canto], raio * 0.72)), alto: f.altos[canto] }
    }
    const por = (p: Vetor, longe: number, quina: Vetor, num: ReturnType<typeof numeroDe>) => {
      const direita = vetorial(num.alto, f.normal)
      const d = menos(p, num.centro)
      saida.push(...p, ...f.normal, ...quina, escalar(d, direita) / lado + 0.5, escalar(d, num.alto) / (lado * esticar) + 0.5, ROTULOS.indexOf(num.rotulo), longe)
    }
    lados.forEach(({ meio, longe, quina }, i) => {
      const j = (i + 1) % n
      for (const [a, b, canto] of [[f.cantos[i], meio, i], [meio, f.cantos[j], j]] as const) {
        const num = numeroDe(canto)
        por(f.centro, longe, quina, num)
        por(a, 0, quina, num)
        por(b, 0, quina, num)
      }
    })
  })
  return new Float32Array(saida)
}
const POR_VERTICE = 13

function folhaDeLetras(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = COLUNAS * CELULA
  c.height = LINHAS * CELULA
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, c.width, c.height)
  g.fillStyle = '#fff'
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  ROTULOS.forEach((r, i) => {
    const x = ((i % COLUNAS) + 0.5) * CELULA
    const y = (Math.floor(i / COLUNAS) + 0.5) * CELULA
    g.font = `800 ${r.length > 1 ? 66 : 80}px "Archivo Variable", system-ui, sans-serif`
    const altura = g.measureText('8').actualBoundingBoxAscent
    g.fillText(r, x, y + altura / 2, CELULA * 0.86)
    // De ponta-cabeça, o 6 e o 9 são iguais: o traço diz qual é o lado de baixo.
    if (r === '6' || r === '9') g.fillRect(x - 21, y + altura / 2 + 8, 42, 7)
  })
  return c
}

const rgb = (hex: string): Vetor => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Vetor

export class Desenhista {
  private gl: WebGL2RenderingContext
  private dado: ReturnType<typeof programa>
  private sombra: ReturnType<typeof programa>
  private malhas = new Map<Numeracao, { vao: WebGLVertexArrayObject; vertices: number }>()
  private quadrado: WebGLVertexArrayObject

  /** Falha se o navegador não tiver WebGL 2. */
  constructor(readonly tela: HTMLCanvasElement) {
    const gl = tela.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true })
    if (!gl) throw new Error('Dados 3D: sem WebGL 2')
    this.gl = gl
    this.dado = programa(gl, VERTICE, FRAGMENTO)
    this.sombra = programa(gl, VERTICE_SOMBRA, FRAGMENTO_SOMBRA)
    this.quadrado = this.guardar(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), [2])
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, folhaDeLetras())
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.enable(gl.CULL_FACE)
  }

  private guardar(dados: Float32Array<ArrayBuffer>, partes: number[]): WebGLVertexArrayObject {
    const { gl } = this
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, dados, gl.STATIC_DRAW)
    const passo = partes.reduce((a, b) => a + b) * 4
    let ate = 0
    partes.forEach((n, i) => {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, passo, ate)
      ate += n * 4
    })
    return vao
  }

  private malhaDe(numeracao: Numeracao) {
    let m = this.malhas.get(numeracao)
    if (!m) {
      const dados = malha(numeracao)
      m = { vao: this.guardar(dados, [3, 3, 3, 4]), vertices: dados.length / POR_VERTICE }
      this.malhas.set(numeracao, m)
    }
    return m
  }

  private texturas = new Map<string, WebGLTexture>()

  /** Liga uma imagem própria nesta posição; false = ela não chegou. */
  private usarImagem(campo: 'imagem' | 'um' | 'vinte', posicao: number, id?: string): boolean {
    const { gl } = this
    const bitmap = id ? figura(id) : undefined
    gl.uniform1i(this.dado.campo(campo), bitmap ? posicao : 0)
    if (!id || !bitmap) return false
    gl.activeTexture(gl.TEXTURE0 + posicao)
    const pronta = this.texturas.get(id)
    if (pronta) gl.bindTexture(gl.TEXTURE_2D, pronta)
    else {
      const nova = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, nova)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT)
      this.texturas.set(id, nova)
    }
    gl.activeTexture(gl.TEXTURE0)
    return true
  }

  get perdido() {
    return this.gl.isContextLost()
  }

  desenhar(dados: DadoNaTela[], camera: Camera) {
    const { gl, dado, sombra } = this
    gl.viewport(0, 0, this.tela.width, this.tela.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)

    gl.disable(gl.DEPTH_TEST)
    sombra.usar()
    gl.uniform3f(sombra.campo('camera'), camera.x, camera.y, camera.longe)
    gl.bindVertexArray(this.quadrado)
    for (const { numeracao, lugar, alfa, apagado } of dados) {
      const altura = Math.max(0, lugar[2])
      const { raio } = solido(NUMERACOES[numeracao].forma)
      gl.uniform4f(sombra.campo('onde'), lugar[0] + 0.1 + altura * 0.22, lugar[1] - 0.12 - altura * 0.3, raio * (1.18 + altura * 0.12), 0)
      gl.uniform1f(sombra.campo('forca'), (0.62 * alfa * (1 - apagado * 0.5)) / (1 + altura * 0.35))
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }

    gl.enable(gl.DEPTH_TEST)
    dado.usar()
    gl.uniform3f(dado.campo('camera'), camera.x, camera.y, camera.longe)
    for (const d of dados) {
      const { vao, vertices } = this.malhaDe(d.numeracao)
      gl.bindVertexArray(vao)
      gl.uniformMatrix3fv(dado.campo('giro'), true, d.giro.flat())
      gl.uniform3fv(dado.campo('lugar'), d.lugar)
      gl.uniform3fv(dado.campo('cheio'), rgb(d.pele.corpo))
      gl.uniform3fv(dado.campo('detalhe'), rgb(d.pele.veio))
      gl.uniform3fv(dado.campo('numero'), rgb(d.pele.numero))
      gl.uniform1i(dado.campo('tipo'), ACABAMENTOS.findIndex((a) => a.chave === d.pele.acabamento))
      const { imagem, um, vinte } = d.pele
      const d20 = d.numeracao === 'd20'
      gl.uniform1i(dado.campo('modo'), this.usarImagem('imagem', 1, imagem?.id) ? (imagem!.modo === 'faces' ? 1 : 2) : 0)
      gl.uniform1i(dado.campo('temUm'), Number(this.usarImagem('um', 2, d20 ? um : undefined)))
      gl.uniform1i(dado.campo('temVinte'), Number(this.usarImagem('vinte', 3, d20 ? vinte : undefined)))
      gl.uniform1f(dado.campo('alfa'), d.alfa)
      gl.uniform1f(dado.campo('apagado'), d.apagado)
      gl.uniform1f(dado.campo('brilho'), d.brilho)
      gl.uniform1f(dado.campo('certo'), d.so ? ROTULOS.indexOf(NUMERACOES[d.numeracao].rotulos[d.so.face]) : 0)
      gl.uniform1f(dado.campo('so'), d.so?.quanto ?? 0)
      gl.drawArrays(gl.TRIANGLES, 0, vertices)
    }
  }

  /** Devolve a memória da placa de vídeo. */
  fechar() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
