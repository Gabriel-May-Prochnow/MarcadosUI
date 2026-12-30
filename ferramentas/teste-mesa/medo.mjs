// Medo em jogo, na ficha: com 0 de Sanidade rola o efeito, entrega-se e recupera. Sem emuladores (`npm run dev`).
import { testarFicha } from './apoio-ficha.mjs'

await testarFicha(async ({ p, celular, confere, avisos, naFicha, botao, foto, fecharAvisos, secao, abrir }) => {
  await abrir({ nex: 50, attributes: { PRE: 2 } }, { san: 10 })
  if (celular) await secao('Agente')
  const agente = () => naFicha('JSON.parse(JSON.stringify(ficha.agente))')
  const medo = p.getByRole('group', { name: 'Medo' })
  await p.getByLabel('Usar Medo em jogo').check()
  confere('com Sanidade, o medo não aparece', !(await medo.count()))
  await p.getByLabel('Sanidade atual').fill('0')
  await p.getByLabel('Sanidade atual').press('Enter')
  await medo.getByRole('button', { name: 'Rolar o efeito de medo' }).click()
  await p.waitForTimeout(400)
  const um = await agente()
  confere('o efeito entrou na ficha', um.scene.fear.length === 1)
  await foto('medo')
  await avisos.getByRole('button', { name: 'Desfazer' }).last().click()
  confere('Desfazer tira', (await agente()).scene.fear.length === 0)
  await fecharAvisos()
  // Um efeito certo, para o resto não depender da sorte.
  await p.evaluate(async () => {
    const { ficha } = await import('/src/lib/estado.svelte.ts')
    ficha.agente.resources.san.current = 0
    ficha.agente.scene.fear = [{ effect: 11, active: true }]
    ficha.agente.conditions.active = ['abalado']
  })
  await medo.getByRole('button', { name: 'Me entregar ao medo' }).click()
  await p.waitForTimeout(400)
  confere('quem se entrega leva o segundo efeito', (await agente()).scene.fear.length === 2 && (await agente()).scene.gaveIn)
  await fecharAvisos()
  await foto('entregue')
  await medo.getByRole('button', { name: /recuperar 10d4/ }).click()
  await p.waitForTimeout(400)
  const fim = await agente()
  confere('na rodada seguinte, a Sanidade volta e o medo passa', fim.resources.san.current >= 10 && !fim.conditions.active.includes('abalado') && !fim.scene.gaveIn)
})
