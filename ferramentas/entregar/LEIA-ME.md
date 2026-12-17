# Entregar ficha na conta de um jogador

Põe uma ficha (arquivo `.json` do site ou do C.R.I.S., como os de `backup-cris/fichas/`) direto na conta de um jogador. Ele não precisa importar nada: entra no site e a ficha já aparece em "Na conta", em nome dele. Serve também para **atualizar** uma ficha que já está lá.

Só roda no PC do dono do site. O programa usa o login do Firebase deste PC (`npx firebase login`, conta dona do projeto). Esse login passa por cima das regras do banco, por isso o próprio programa confere o que as regras confeririam.

## Antes

1. O e-mail do jogador está em `permitidos`, em minúsculas.
2. O jogador entrou no site **uma vez** com o Google. Sem isso, a conta dele ainda não existe.

## Como usar

Primeiro só veja o plano. Nada é gravado:

```powershell
npm run entregar -- "D:\Projetos Claude\FichaOrdemParanormal\backup-cris\fichas\cris-GMU6beENhiSM1bHrP6Rs.json" arthurpmg@hotmail.com
```

Se o plano estiver certo, rode de novo com `--confirmar`:

```powershell
npm run entregar -- "D:\Projetos Claude\FichaOrdemParanormal\backup-cris\fichas\cris-GMU6beENhiSM1bHrP6Rs.json" arthurpmg@hotmail.com --confirmar
```

Para **atualizar** uma ficha que já está na conta do jogador, acrescente `--substituir`. A versão do arquivo troca a da conta, inclusive o que o jogador tiver mudado no site, por isso o programa recusa sem essa opção. A campanha e o "Mestre pode editar" da ficha continuam como estão.

## O que ele confere

- A pessoa entrou no site pelo menos uma vez. Se o e-mail não estiver em `permitidos`, ele só avisa.
- A ficha não está na conta de **outra** pessoa. Se estiver, ele recusa.
- O limite de 5 fichas por pessoa.
- Tudo é gravado de uma vez: a ficha, as imagens e a lista de fichas da pessoa. Ou entra tudo, ou nada.
- Depois de gravar, ele lê de volta como o site leria e compara com o arquivo.

## Conferir quem vê cada ficha

`npm run auditar` só lê. Ele confere se as regras publicadas são as deste repositório e lista cada ficha com quem consegue vê-la: o dono e, se ela estiver numa campanha, o mestre dela. Também aponta fichas sem dono.

## Testar sem mexer no banco real

Use `--emulador`, com `npm run emuladores` rodando. Ele usa as contas de teste do emulador.
