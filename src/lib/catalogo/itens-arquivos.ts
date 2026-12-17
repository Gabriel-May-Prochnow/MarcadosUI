// Itens dos pacotes mensais Arquivos Secretos (Jambô).
// Só dados de regra (categoria, espaços, estatísticas) e a página.

import type { ItemCatalogo } from './tipos'

export const ITENS_ARQUIVOS: ItemCatalogo[] = [
  // ---------- Arquivos Secretos #1 ----------
  { id: 'as01-agrupador-ritualistico', nome: 'Agrupador Ritualístico', tipo: 'geral', categoria: 2, espacos: 1, grupo: 'Itens paranormais', fonte: ['as01', 54] },
  { id: 'as01-amuleto-sinalizador', nome: 'Amuleto Sinalizador de (elemento)', tipo: 'geral', categoria: 2, espacos: 1, grupo: 'Itens paranormais', fonte: ['as01', 54] },
  { id: 'as01-rubra', nome: 'Rubra', tipo: 'geral', categoria: 2, espacos: 1, grupo: 'Itens paranormais', fonte: ['as01', 54] },
  { id: 'as01-arpao-do-pescador', nome: 'Arpão do Pescador', tipo: 'amaldicoado', categoria: 3, espacos: 1, grupo: 'Itens amaldiçoados', elemento: 'Sangue', fonte: ['as01', 55] },
  { id: 'as01-combustivel-de-sangue', nome: 'Combustível de Sangue', tipo: 'amaldicoado', categoria: 3, espacos: 1, grupo: 'Itens amaldiçoados', elemento: 'Sangue', fonte: ['as01', 55] },
  { id: 'as01-marreta-transtornada', nome: 'Marreta Transtornada', tipo: 'amaldicoado', categoria: 4, espacos: 2, grupo: 'Itens amaldiçoados', elemento: 'Sangue', fonte: ['as01', 55] },
  // ---------- Arquivos Secretos #9 ----------
  { id: 'as09-ariete-portatil', nome: 'Aríete portátil', tipo: 'geral', categoria: 0, espacos: 5, grupo: 'Itens operacionais', fonte: ['as09', 42] },
  { id: 'as09-capacete-tatico', nome: 'Capacete tático', tipo: 'protecao', categoria: 2, espacos: 1, grupo: 'Proteções', fonte: ['as09', 43] },
  { id: 'as09-boroscopio-articulado', nome: 'Boroscópio articulado', tipo: 'geral', categoria: 1, espacos: 1, grupo: 'Itens operacionais', fonte: ['as09', 43] },
  { id: 'as09-rifle-de-atirador-designado', nome: 'Rifle de atirador designado', tipo: 'arma', categoria: 3, espacos: 3, grupo: 'Armas táticas', arma: { dano: '2d10', critico: [19, 3], tipoDano: 'Balístico', alcance: 'Médio', proficiencia: 'Táticas', tipoArma: 'Arma de Fogo', empunhadura: 'Duas Mãos', municao: 'Balas longas' }, fonte: ['as09', 43] },
  { id: 'as09-drone-de-combate-tatico', nome: 'Drone de combate tático', tipo: 'geral', categoria: 3, espacos: 2, grupo: 'Itens operacionais', fonte: ['as09', 44] },
  { id: 'as09-escudo-balistico-led', nome: 'Escudo balístico LED', tipo: 'protecao', categoria: 2, espacos: 2, grupo: 'Proteções', defesa: 2, fonte: ['as09', 50] },
  // Funciona como o lançador de granadas (AS #4, p. 71), com uma granada por vez.
  { id: 'as09-lancador-de-granadas-portatil', nome: 'Lançador de granadas portátil', tipo: 'geral', categoria: 2, espacos: 1, grupo: 'Armas táticas', fonte: ['as09', 51] },
  { id: 'as09-machado-tatico', nome: 'Machado tático', tipo: 'arma', categoria: 2, espacos: 1, grupo: 'Armas táticas', arma: { dano: '1d8', critico: [20, 3], tipoDano: 'Corte', alcance: 'Curto', proficiencia: 'Táticas', tipoArma: 'Corpo a Corpo', empunhadura: 'Uma Mão' }, fonte: ['as09', 51] },
  { id: 'as09-espingarda-serrada', nome: 'Espingarda serrada', tipo: 'arma', categoria: 1, espacos: 1, grupo: 'Armas táticas', arma: { dano: '3d6', critico: [20, 3], tipoDano: 'Balístico', alcance: 'Curto', proficiencia: 'Táticas', tipoArma: 'Arma de Fogo', empunhadura: 'Uma Mão', municao: 'Cartuchos' }, fonte: ['as09', 51] },
  { id: 'as09-dardos-condutores', nome: 'Dardos condutores', tipo: 'municao', categoria: 1, espacos: 1, grupo: 'Munições', fonte: ['as09', 52] },
  { id: 'as09-pistola-taser', nome: 'Pistola taser', tipo: 'arma', categoria: 2, espacos: 1, grupo: 'Armas simples', arma: { dano: '2d6', critico: [20, 3], tipoDano: 'Eletricidade', alcance: 'Curto', proficiencia: 'Simples', tipoArma: 'Disparo', empunhadura: 'Uma Mão', municao: 'Dardos condutores' }, fonte: ['as09', 52] },
  // ---------- Arquivos Secretos #4 ----------
  { id: 'as04-granada-ctrl-c-ctrl-v', nome: 'Granada Ctrl+C Ctrl+V', tipo: 'amaldicoado', categoria: 2, espacos: 1, grupo: 'Itens amaldiçoados', elemento: 'Energia', fonte: ['as04', 70] },
  { id: 'as04-granada-de-gas-lacrimogeneo', nome: 'Granada de gás lacrimogêneo', tipo: 'geral', categoria: 1, espacos: 1, grupo: 'Explosivos', fonte: ['as04', 70] },
  { id: 'as04-granada-de-tinta', nome: 'Granada de tinta', tipo: 'geral', categoria: 0, espacos: 1, grupo: 'Explosivos', fonte: ['as04', 70] },
  // O dano depende da granada disparada: fica como item, sem ficha de arma.
  { id: 'as04-lancador-de-granadas', nome: 'Lançador de granadas', tipo: 'geral', categoria: 2, espacos: 2, grupo: 'Armas pesadas', fonte: ['as04', 71] },
  // ---------- Arquivos Secretos #5 ----------
  { id: 'as05-faixas-da-videncia', nome: 'Faixas da Vidência', tipo: 'amaldicoado', categoria: 3, espacos: 1, grupo: 'Itens amaldiçoados', elemento: 'Morte', fonte: ['as05', 60] },
  { id: 'as05-joias-da-mente', nome: 'Joias da Mente', tipo: 'amaldicoado', categoria: 3, espacos: 1, grupo: 'Itens amaldiçoados', elemento: 'Conhecimento', fonte: ['as05', 60] },
  { id: 'as05-camera-filmadora', nome: 'Câmera filmadora', tipo: 'geral', categoria: 1, espacos: 1, grupo: 'Acessórios', fonte: ['as05', 60] },
  { id: 'as05-larva-da-furia', nome: 'Larva da Fúria', tipo: 'amaldicoado', categoria: 2, espacos: 1, grupo: 'Itens amaldiçoados', elemento: 'Sangue', fonte: ['as05', 61] },
  { id: 'as05-skate-caotico', nome: 'Skate Caótico', tipo: 'amaldicoado', categoria: 2, espacos: 2, grupo: 'Itens amaldiçoados', elemento: 'Energia', fonte: ['as05', 61] },
  { id: 'as05-tenis-lepidos', nome: 'Tênis Lépidos', tipo: 'amaldicoado', categoria: 3, espacos: 1, grupo: 'Itens amaldiçoados', elemento: 'Energia', fonte: ['as05', 61] },
  // ---------- Arquivos Secretos #6 ----------
  { id: 'as06-anel-invertido', nome: 'Anel Invertido', tipo: 'amaldicoado', categoria: 2, espacos: 0.5, grupo: 'Itens amaldiçoados', elemento: 'Morte', fonte: ['as06', 73] },
  { id: 'as06-aplicador-de-adrenalina', nome: 'Aplicador de adrenalina', tipo: 'geral', categoria: 1, espacos: 1, grupo: 'Medicamentos', fonte: ['as06', 73] },
  { id: 'as06-lanca-nitrogenio', nome: 'Lança-nitrogênio', tipo: 'arma', categoria: 3, espacos: 2, grupo: 'Armas pesadas', arma: { dano: '6d6', critico: [20, 2], tipoDano: 'Frio', alcance: 'Curto', proficiencia: 'Pesadas', tipoArma: 'Arma de Fogo', empunhadura: 'Duas Mãos', municao: 'Combustível' }, fonte: ['as06', 73] },
  // ---------- Arquivos Secretos #7 ----------
  { id: 'as07-carranca-cacadora', nome: 'Carranca Caçadora', tipo: 'geral', categoria: 1, espacos: 2, grupo: 'Itens paranormais', fonte: ['as07', 78] },
  // Arma simples corpo a corpo de duas mãos (1d12 corte, 20/x2), mas item amaldiçoado não leva dados de arma no catálogo.
  { id: 'as07-cajado-da-cruz-de-sangue', nome: 'Cajado da Cruz de Sangue', tipo: 'amaldicoado', categoria: 3, espacos: 2, grupo: 'Itens amaldiçoados', elemento: 'Sangue', fonte: ['as07', 78] },
  { id: 'as07-pe-de-coelho', nome: 'Pé de Coelho', tipo: 'geral', categoria: 1, espacos: 1, grupo: 'Itens paranormais', fonte: ['as07', 79] },
  { id: 'as07-sal-dourado', nome: 'Sal Dourado', tipo: 'geral', categoria: 1, espacos: 1, grupo: 'Itens paranormais', fonte: ['as07', 79] },
  { id: 'as07-terco-maculado', nome: 'Terço Maculado', tipo: 'amaldicoado', categoria: 2, espacos: 1, grupo: 'Itens amaldiçoados', elemento: 'Sangue', fonte: ['as07', 79] },
  // ---------- Arquivos Secretos #2 ----------
  { id: 'as02-bandagem', nome: 'Bandagem', tipo: 'geral', categoria: 1, espacos: 0.5, grupo: 'Itens operacionais', fonte: ['as02', 21] },
  { id: 'as02-bussola', nome: 'Bússola', tipo: 'geral', categoria: 1, espacos: 1, grupo: 'Itens operacionais', fonte: ['as02', 21] },
  { id: 'as02-caixa-de-ferramentas', nome: 'Caixa de ferramentas', tipo: 'geral', categoria: 1, espacos: 2, grupo: 'Itens operacionais', fonte: ['as02', 21] },
  { id: 'as02-dose-de-alcool', nome: 'Dose de álcool', tipo: 'geral', categoria: 1, espacos: 0.5, grupo: 'Itens operacionais', fonte: ['as02', 21] },
  { id: 'as02-incenso', nome: 'Incenso', tipo: 'geral', categoria: 1, espacos: 0.5, grupo: 'Itens operacionais', fonte: ['as02', 21] },
  { id: 'as02-kit-de-escalada', nome: 'Kit de escalada', tipo: 'geral', categoria: 1, espacos: 2, grupo: 'Itens operacionais', fonte: ['as02', 21] },
  { id: 'as02-pedra-de-amolar', nome: 'Pedra de amolar', tipo: 'geral', categoria: 1, espacos: 0.5, grupo: 'Itens operacionais', fonte: ['as02', 21] },
  // Armas amaldiçoadas desta edição: os dados de arma ficam no livro (item amaldiçoado não leva arma no catálogo).
  { id: 'as02-machado-do-mutilador', nome: 'Machado do Mutilador', tipo: 'amaldicoado', categoria: 4, espacos: 1, grupo: 'Itens amaldiçoados', elemento: 'Sangue', fonte: ['as02', 41] },
  { id: 'as02-elmo-do-colosso', nome: 'Elmo do Colosso', tipo: 'amaldicoado', categoria: 3, espacos: 3, grupo: 'Itens amaldiçoados', elemento: 'Energia', fonte: ['as02', 47] },
  { id: 'as02-manoplas-do-colosso', nome: 'Manoplas do Colosso', tipo: 'amaldicoado', categoria: 4, espacos: 3, grupo: 'Itens amaldiçoados', elemento: 'Energia', fonte: ['as02', 47] },
  { id: 'as02-punhal-x', nome: 'Punhal X', tipo: 'amaldicoado', categoria: 4, espacos: 1, grupo: 'Itens amaldiçoados', elemento: 'Conhecimento', fonte: ['as02', 53] },
  { id: 'as02-sniper-fantasma', nome: 'Sniper Fantasma', tipo: 'amaldicoado', categoria: 4, espacos: 2, grupo: 'Itens amaldiçoados', elemento: 'Morte', fonte: ['as02', 59] },
  // O livro não diz o elemento da Antena.
  { id: 'as02-a-antena', nome: 'A Antena', tipo: 'amaldicoado', categoria: 4, espacos: 2, grupo: 'Itens amaldiçoados', fonte: ['as02', 67] },
  { id: 'as02-catalisador-sofisticado-e-horrorizado', nome: 'Catalisador Sofisticado e Horrorizado', tipo: 'geral', categoria: 3, espacos: 1, grupo: 'Itens paranormais', fonte: ['as02', 75] },
  { id: 'as02-faca-predadora', nome: 'Faca Predadora', tipo: 'amaldicoado', categoria: 4, espacos: 1, grupo: 'Itens amaldiçoados', elemento: 'Sangue', fonte: ['as02', 93] },
]
