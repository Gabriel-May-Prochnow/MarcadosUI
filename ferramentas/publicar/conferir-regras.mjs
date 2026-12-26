// Para a publicação se o `firestore.rules` mudou e ainda não foi publicado: o site novo poderia
// depender das regras novas. A conta usada aqui só lê as regras; publicá-las é pelo notebook.
import { readFileSync } from 'node:fs'

const API = 'https://firebaserules.googleapis.com/v1'
async function pedir(caminho) {
  const r = await fetch(`${API}/${caminho}`, {
    headers: { Authorization: `Bearer ${process.env.TOKEN}`, 'x-goog-user-project': 'marcadosui' },
  })
  if (!r.ok) throw new Error(`${caminho}: ${r.status} ${(await r.text()).slice(0, 400)}`)
  return r.json()
}
const normalizar = (s) => s.replace(/\r\n/g, '\n').trim()

const { rulesetName } = await pedir('projects/marcadosui/releases/cloud.firestore')
const { source } = await pedir(rulesetName)
const noAr = normalizar(source.files.map((f) => f.content).join('\n'))
if (noAr !== normalizar(readFileSync('firestore.rules', 'utf8'))) {
  console.error('::error::As regras do Firestore no ar são diferentes das deste código. Publique as regras pelo notebook antes do site.')
  process.exit(1)
}
console.log('Regras do Firestore iguais às do código.')
