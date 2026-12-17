# Ficha de Agente (Ordem Paranormal)

Ficha digital de agente para o RPG Ordem Paranormal: atributos, perícias, recursos, combate, habilidades, rituais, inventário e rolagens com histórico. Projeto próprio, sem logo, imagens ou código de outros sites.

**Site do grupo: https://marcadosui.web.app** (entrada com Google; só e-mails liberados pelo dono).

As fichas ficam **na conta** (Firebase: login com Google + Firestore) ou **neste aparelho** (IndexedDB, sem login), com salvamento automático. Na conta, cada pessoa vê só as próprias fichas; o mestre vê também as fichas postas na campanha dele.

## Como rodar

Requer Node.js 20 ou mais novo.

```powershell
npm install
npm run dev
```

Abra http://localhost:5173.

Outros comandos:

| Comando | O que faz |
|---|---|
| `npm test` | Testes das fórmulas, dos dados e da importação (Vitest) |
| `npm run check` | Checagem de tipos (svelte-check + tsc) |
| `npm run build` | Gera o site estático em `dist/` |
| `npm run preview` | Serve o `dist/` localmente |

O site é publicado no Firebase Hosting (projeto `marcadosui`) com `npm run build` e `npx firebase deploy --only hosting`. O build precisa do `.env.local` com as chaves públicas do Firebase; sem ele, o site roda só no modo "Neste aparelho".

## Importar e exportar (JSON)

Na lista de agentes:

- **Importar JSON**: aceita um ou vários arquivos. Cada arquivo pode ter um agente avulso, uma lista de agentes ou o formato exportado pelo próprio site. Antes de gravar, aparece um resumo: agentes válidos, agentes com problema (com o campo e o motivo) e, se já existir uma ficha com o mesmo id, a escolha entre importar como cópia, substituir ou ignorar.
- **Exportar**: por agente (ícone no card) ou todos de uma vez.

Campos ausentes recebem valor padrão; campos com tipo errado fazem o agente ser recusado (os outros do mesmo arquivo continuam). Valores calculados (bônus, defesa, máximos) não fazem parte do arquivo; se vierem, são ignorados.

Há um exemplo em [`exemplos/agente-exemplo.json`](exemplos/agente-exemplo.json). O formato completo, com os valores padrão, está em [`src/lib/esquema.ts`](src/lib/esquema.ts).

Formato do arquivo exportado:

```json
{
  "formato": "ficha-ordem-paranormal",
  "versao": 1,
  "exportadoEm": "2026-12-15T20:00:00.000Z",
  "agentes": [ { "info": { "name": "..." }, "attributes": { "AGI": 1 }, "...": "..." } ]
}
```

## Regras implementadas

- **Perícia**: rola d20 em quantidade igual ao atributo e fica com o maior; atributo 0 rola 2d20 e fica com o menor. Bônus = treino + outros.
- **PV / PE / SAN máximos** pela classe de cálculo (Combatente, Especialista, Ocultista) e NEX, somando automações de habilidades. Qualquer máximo pode ser editado à mão (aparece "manual" com botão para voltar ao calculado).
- **PE por turno** = NEX ÷ 5. **Defesa** = 10 + AGI + equip. + outros. **Bloqueio** = bônus de Fortitude; **Esquiva** = bônus de Reflexos (mínimo 0).
- **Carga máxima** = FOR × 5 (mínimo 2); carga atual = espaços × quantidade dos itens.
- **DT de rituais** = 10 + limite de PE + PRE (editável).
- **Ataque**: teste da perícia da arma + ataque bônus; dano com atributo de dano; no crítico (margem) os dados de dano são multiplicados.
- **Patente** preenche os limites de itens por categoria (editáveis).
- Equipar uma arma no inventário cria o ataque correspondente no Combate.

## Ainda não feito

- Login, campanhas e log de rolagens compartilhado em tempo real (o log atual é local, deste navegador).
- Regras opcionais do "Sobrevivendo ao Horror" (o campo `ruleVersion` já existe no formato).
- Catálogos de habilidades, rituais e itens prontos.
- Automação além de "+X por NEX" / "+X fixo" em PV, SAN, PE e Defesa.
