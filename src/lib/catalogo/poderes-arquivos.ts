// Poderes dos pacotes mensais Arquivos Secretos (Jambô), edição por edição.
// Só nome, origem (classe, trilha, origem, elemento), pré-requisitos, custo fixo em PE e a página.
// O texto de cada poder fica com quem joga (descrição editável na ficha).

import type { PoderCatalogo } from './tipos'

export const PODERES_ARQUIVOS: PoderCatalogo[] = [
  // ---------- Arquivos Secretos #1 ----------
  { id: 'as01-macula-ritualistica', nome: 'Mácula Ritualística', tipo: 'origem', origem: 'Ferido por Ritual', fonte: ['as01', 43] },
  { id: 'as01-sofrimento-de-sangue', nome: 'Sofrimento de Sangue', tipo: 'origem', origem: 'Transtornado Arrependido', fonte: ['as01', 43] },
  { id: 'as01-ritual-intenso', nome: 'Ritual Intenso', tipo: 'classe', classe: 'Ocultista', requisitos: 'Pre 2', fonte: ['as01', 44] },
  { id: 'as01-saude-sobrenatural', nome: 'Saúde Sobrenatural', tipo: 'classe', classe: 'Ocultista', requisitos: 'Int 2, Pre 2, ritual de 1º círculo', custo: '3 PE', fonte: ['as01', 44] },
  { id: 'as01-acostumado-a-maldicao', nome: 'Acostumado à Maldição de (Elemento)', tipo: 'classe', classe: 'Ocultista', requisitos: 'Int 2, ritual de 2º círculo do elemento', fonte: ['as01', 44] },
  { id: 'as01-reter-ritual-de-combate', nome: 'Reter Ritual de Combate', tipo: 'classe', classe: 'Ocultista', requisitos: 'Int 2, ritual de 1º círculo, regra Reter Ritual', fonte: ['as01', 44] },
  { id: 'as01-maledictologo-identificacao-macabra', nome: 'Identificação Macabra', tipo: 'trilha', classe: 'Ocultista', trilha: 'Maledictólogo', nex: 10, custo: '1 PE', fonte: ['as01', 45] },
  { id: 'as01-maledictologo-compreensao-de-maldicoes', nome: 'Compreensão de Maldições', tipo: 'trilha', classe: 'Ocultista', trilha: 'Maledictólogo', nex: 40, custo: '3 PE', fonte: ['as01', 45] },
  { id: 'as01-maledictologo-reproduzir-maldicao', nome: 'Reproduzir Maldição', tipo: 'trilha', classe: 'Ocultista', trilha: 'Maledictólogo', nex: 65, custo: '3 PE', fonte: ['as01', 45] },
  { id: 'as01-maledictologo-maldicao-suprema', nome: 'Maldição Suprema', tipo: 'trilha', classe: 'Ocultista', trilha: 'Maledictólogo', nex: 99, fonte: ['as01', 45] },
  { id: 'as01-habilidade-aprimorada', nome: '(Habilidade) Aprimorada', tipo: 'geral', fonte: ['as01', 46] },
  { id: 'as01-instintos-urbanos', nome: 'Instintos Urbanos', tipo: 'geral', requisitos: 'Agi 2', fonte: ['as01', 46] },
  { id: 'as01-cicatrizes-expostas', nome: 'Cicatrizes Expostas', tipo: 'geral', requisitos: 'ter cicatrizes', fonte: ['as01', 46] },
  { id: 'as01-curiosidade-oculta', nome: 'Curiosidade Oculta', tipo: 'geral', requisitos: 'Int 2', custo: '2 PE', fonte: ['as01', 46] },
  { id: 'as01-especialista-esoterico', nome: 'Especialista Esotérico', tipo: 'geral', requisitos: 'Int 3, ritual de 2º círculo, Domínio Esotérico', fonte: ['as01', 46] },
  { id: 'as01-ferro-maculado', nome: 'Ferro Maculado', tipo: 'paranormal', elemento: 'Sangue', fonte: ['as01', 47] },
  { id: 'as01-placas-sanguinolentas', nome: 'Placas Sanguinolentas', tipo: 'paranormal', elemento: 'Sangue', requisitos: 'conjurar ritual de Sangue', fonte: ['as01', 47] },
  { id: 'as01-sangue-corrosivo', nome: 'Sangue Corrosivo', tipo: 'paranormal', elemento: 'Sangue', custo: '1 PE', fonte: ['as01', 47] },
  { id: 'as01-sangue-prazeroso', nome: 'Sangue Prazeroso', tipo: 'paranormal', elemento: 'Sangue', requisitos: 'Sangue 1', fonte: ['as01', 47] },
  // ---------- Arquivos Secretos #9 ----------
  { id: 'as09-full-metal-jacket', nome: 'Full Metal Jacket', tipo: 'origem', origem: 'Veterano de Conflito Armado', custo: '2 PE', fonte: ['as09', 38] },
  { id: 'as09-treinamento-com-arsenal', nome: 'Treinamento com Arsenal', tipo: 'origem', origem: 'Treinado pela Hell Hunters', fonte: ['as09', 38] },
  { id: 'as09-municiador-ambulante', nome: 'Municiador Ambulante', tipo: 'classe', classe: 'Combatente', requisitos: 'Int 2', fonte: ['as09', 39] },
  { id: 'as09-ripostar-ousado', nome: 'Ripostar Ousado', tipo: 'classe', classe: 'Combatente', requisitos: 'Agi 2, treinado em Luta', custo: '2 PE', fonte: ['as09', 39] },
  { id: 'as09-tiro-intuitivo', nome: 'Tiro Intuitivo', tipo: 'classe', classe: 'Combatente', requisitos: 'veterano em Pontaria', fonte: ['as09', 39] },
  { id: 'as09-tatica-de-abordagem', nome: 'Tática de Abordagem', tipo: 'classe', classe: 'Combatente', requisitos: 'Int 1, veterano em Tática', fonte: ['as09', 39] },
  { id: 'as09-incursor-close-quarters-battle', nome: 'Close Quarters Battle', tipo: 'trilha', classe: 'Combatente', trilha: 'Incursor', nex: 10, fonte: ['as09', 40] },
  { id: 'as09-incursor-especialista-tatico', nome: 'Especialista Tático', tipo: 'trilha', classe: 'Combatente', trilha: 'Incursor', nex: 40, fonte: ['as09', 40] },
  { id: 'as09-incursor-proteger-refens', nome: 'Proteger Reféns', tipo: 'trilha', classe: 'Combatente', trilha: 'Incursor', nex: 65, custo: '2 PE', fonte: ['as09', 40] },
  { id: 'as09-incursor-alvo-prioritario', nome: 'Alvo-prioritário', tipo: 'trilha', classe: 'Combatente', trilha: 'Incursor', nex: 99, custo: '5 PE', fonte: ['as09', 40] },
  { id: 'as09-piloto-de-drone-companheiro-drone', nome: 'Companheiro Drone', tipo: 'trilha', classe: 'Especialista', trilha: 'Piloto de Drone', nex: 10, fonte: ['as09', 41] },
  { id: 'as09-piloto-de-drone-drone-em-combate', nome: 'Drone em Combate', tipo: 'trilha', classe: 'Especialista', trilha: 'Piloto de Drone', nex: 40, custo: '3 PE', fonte: ['as09', 41] },
  { id: 'as09-piloto-de-drone-drone-em-interludio', nome: 'Drone em Interlúdio', tipo: 'trilha', classe: 'Especialista', trilha: 'Piloto de Drone', nex: 65, custo: '3 PE', fonte: ['as09', 41] },
  { id: 'as09-piloto-de-drone-drone-de-eficiencia-maxima', nome: 'Drone de Eficiência Máxima', tipo: 'trilha', classe: 'Especialista', trilha: 'Piloto de Drone', nex: 99, custo: '5 PE', fonte: ['as09', 41] },
]
