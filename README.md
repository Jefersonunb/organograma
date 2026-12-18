# PICAPS · Organograma

Painel de trabalho do PICAPS (Fiocruz Brasília): quem somos, o que fazemos e o que entregamos.
Site: <https://jefersonunb.github.io/organograma/> · container local: `http://localhost:8095`.
A proposta completa e o roteiro estão em [`docs/proposta-e-roteiro.md`](docs/proposta-e-roteiro.md).

## Situação (18/12/2026)

| Fase | O que entrega | Situação |
| --- | --- | --- |
| 1 · Acesso seguro | Login por e-mail, perfis por linha, histórico de alterações, aviso de privacidade | No ar desde 17/12/2026 |
| 2 · Trabalho da linha | Projetos com marcos, prazos, produtos com TRL, arquivos e links | No ar desde 17/12/2026 |
| 3 · Equipes e competências | Painel Início, mapa de competências com níveis, vocabulário, cartão da linha | No ar desde 17/12/2026 |
| 4 · Processos e produtos | Fluxos de trabalho, reuniões e decisões, régua SRL, funil de ideias, ficha para o NIT | Próxima |
| 5 · Rede e integrações | Parceiros e territórios, mapa de colaboração, Lattes e ORCID, login gov.br, vitrine | Depende de acordos |

O site publicado e o container usam o mesmo banco no Supabase e exigem login. Só entram os
e-mails cadastrados em **Acessos e perfis** (tabela `autorizados`).

## Instalar no computador

O PICAPS é um aplicativo web instalável (PWA). No Chrome ou no Edge, abra o site e clique em
**Instalar** no aviso do canto inferior direito, ou no ícone de instalação na barra de endereço
(também em menu ⋮ → *Transmitir, salvar e compartilhar* → *Instalar página como app*). Ele passa a
abrir numa janela própria, com ícone na área de trabalho, no menu Iniciar e atalhos para Início,
Organograma e Competências. Funciona tanto pelo site publicado quanto pelo container (`http://localhost:8095`).

O aplicativo instalado é o mesmo site: atualiza sozinho a cada envio ao GitHub, usa o mesmo login e
os mesmos dados. Sem internet, abre a tela inicial, mas os dados só aparecem com conexão.
Para desinstalar: na janela do app, menu ⋮ → *Desinstalar PICAPS*.

## O que a aplicação faz

- **Quatro seções** no topo: **Início** (`#/inicio`), **Organograma** (`#/`), **Competências** (`#/competencias`) e **Guia** (`#/guia`).
- **Guia de navegação e tour:** o Guia explica cada seção e subseção, com imagens das telas (dados ilustrativos,
  em `assets/guia/`), e tem um tour interativo que destaca cada parte do organograma (setas avançam, Esc sai).
  Na primeira visita aparece o convite “Primeira vez no PICAPS?”.
- **Organograma:** a caixa "Visualização" alterna entre **Mandala**, **Mosaico proporcional** e
  **Quadro do fluxo**. Wagner fica no centro; o **fluxo metodológico** é o anel azul numerado. Linhas fora
  do fluxo (Inovação e Administrativo) aparecem como mandalas-satélite à direita. Pessoas sem linha ficam
  listadas abaixo do mapa.
- **Linha de atuação:** é o nome na interface do que no banco se chama `eixos`/`eixo_id`. Cada linha tem
  uma página (`#/linha/<id>`) com visão geral, cartão da linha, equipe, projetos, prazos, produtos,
  competências da equipe, arquivos, conexões e atividade recente.
- **Ficha da pessoa:** formação, habilidades, atuação CTIS, competências com nível, Lattes e ORCID.
- **Conexões:** ligam linhas e pessoas, com tipo de interação (colaboração, facilitação ou serviço).
- **Busca:** no organograma, procura em nomes, fichas e linhas sem diferenciar acentos; em Competências,
  responde “quem sabe o quê”.
- **Dicas ao passar o mouse:** cada seção, subseção e funcionalidade mostra um breve descritivo numa
  janelinha enquanto o cursor estiver sobre ela (ou ao chegar pelo teclado). Os textos ficam em `js/dicas.js`.

Os dados iniciais vieram do quadro da equipe de 30/11/2026. Informações de bolsa e custo foram
retiradas em dezembro de 2026; a coluna `bolsa` e a tabela `cofre` seguem no banco, sem uso e
fechadas para quem não é administrador.

## Como funciona a segurança

O GitHub Pages publica só o código da página, que é público. **Nenhum dado fica no GitHub.**

Nomes, fichas, conexões, projetos e arquivos ficam no Supabase. O banco só entrega e aceita dados de quem fez login com um e-mail da tabela `autorizados`, e cada perfil só altera o que lhe cabe (regras em `supabase/migrations/`). Quem abre o site sem login, ou com um e-mail fora da lista, não vê nada.

A chave `anon` do arquivo `config.js` é pública por natureza; o que protege os dados são essas regras. **Nunca** coloque a chave `service_role` no site.

---

## Instalação (uma vez, cerca de 15 minutos)

### 1. Criar o projeto no Supabase

1. Crie uma conta e um projeto em <https://supabase.com> (o plano gratuito basta).
2. No projeto, abra **SQL Editor → New query**.
3. Rode, em ordem, os arquivos de `supabase/migrations/` (cada um numa query, clicando em **Run**).
   Antes, confira no primeiro o e-mail de quem vai administrar (hoje: jefersonunb@gmail.com).
4. Numa nova query, cole `supabase/seed.sql` e clique em **Run**. Isso carrega linhas, pessoas, conexões e fluxo.
5. Em **Project Settings → API**, copie a **Project URL** e a chave **anon public**.

### 2. Configurar o site

Edite `config.js` com os dois valores:

```js
window.APP_CONFIG = {
  SUPABASE_URL: 'https://xxxxxxxx.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOi...',
};
```

Com os campos vazios, o site roda em **modo demonstração**: sem login, e as edições ficam só no navegador. É útil para testar.

### 3. Publicar no GitHub Pages

1. Envie os arquivos para o repositório, na branch `main`.
2. No GitHub, abra **Settings → Pages**. Em *Source*, escolha **Deploy from a branch**, depois a branch `main` e a pasta `/ (root)`, e salve.
3. Em 1–2 minutos o site sai em `https://<usuario>.github.io/<repositorio>/`.

> O GitHub Pages gratuito exige repositório **público**. Isso não expõe os dados, que ficam no Supabase. Para deixar o código privado também, é preciso um plano pago do GitHub, ou publicar a mesma pasta em outro serviço (Netlify, Vercel, Cloudflare Pages).

### 4. Ligar o login ao endereço do site

No Supabase, em **Authentication → URL Configuration**:

- **Site URL**: o endereço do Pages, por exemplo `https://jefersonunb.github.io/nome-do-repositorio/`
- **Redirect URLs**: adicione o mesmo endereço e, para o container, `http://localhost:8095/**`.

Sem isso, o link do e-mail volta para o endereço errado.

### 5. Autorizar pessoas

Entre com o e-mail de administrador. Clique em **Acessos e perfis** no topo, informe o e-mail da pessoa, escolha o perfil (administração, coordenação, referência, membro ou leitura) e as linhas, e salve. Ela entra com o próprio e-mail e recebe um link de acesso.

Também é possível autorizar direto no banco:

```sql
insert into public.autorizados (email, perfil) values ('pessoa@exemplo.org', 'leitor');
```

---

## Desenvolvimento local (container no seu computador)

Enquanto não há domínio e servidor próprios, o desenvolvimento roda num container
do Docker Desktop, com uma cópia completa do sistema: o app e um **Supabase local**
(banco, login, arquivos e tempo real), separados do site publicado.

**Abrir:** no VS Code com a extensão *Dev Containers*, use
`Dev Containers: Clone Repository in Container Volume…` com
`https://github.com/Jefersonunb/organograma` (ou abra o link
`vscode://ms-vscode-remote.remote-containers/cloneInVolume?url=https://github.com/Jefersonunb/organograma`).
Na primeira vez leva alguns minutos (baixa as imagens do Supabase). Depois:

| Endereço | O quê |
|---|---|
| http://localhost:3000 | o app, usando o banco local (selo amarelo "Ambiente local") |
| http://localhost:54323 | Supabase Studio: ver e editar as tabelas locais (desligado por padrão para poupar memória; ligue com `SUPABASE_COMPLETO=1 bash scripts/garantir-banco.sh`) |
| http://localhost:54324 | caixa de e-mails de teste (login por e-mail na Fase 1) |

**Trabalho em paralelo com o GitHub**
- O container confere o GitHub a cada minuto (`scripts/sincronizar.sh`) e se atualiza
  sozinho quando não há alterações suas pendentes; o navegador recarrega sozinho.
  Migrações novas do banco (`supabase/migrations/`) são aplicadas no banco local.
- O que você mudar no container só vai para o GitHub (e para o site publicado) quando
  você fizer *Commit* e *Sincronizar* no VS Code — nada é enviado automaticamente.
- Na primeira subida, os dados atuais da nuvem são copiados para o banco local.
  Para copiar de novo (substitui os dados locais): `npm run copiar-dados`.
  O banco local é de testes: as edições nele **não** vão para a nuvem.

**Comandos** (terminal do VS Code, dentro do container): `npm run iniciar`,
`npm run parar`, `npm run banco:zerar` (recria o banco local do zero com
`supabase/seed.sql`), `npm run banco:status`. Registros em `.dev/logs/`.

**Memória:** o Supabase local usa cerca de 2–3 GB. Se faltar memória, o app abre mesmo assim
e o banco é tentado de novo a cada poucos minutos (`scripts/garantir-banco.sh`, registro em
`.dev/logs/banco.log`): basta parar outros containers no Docker Desktop.

**Mudanças no banco:** cada mudança de estrutura vira um arquivo novo em
`supabase/migrations/` (testado primeiro no banco local). As migrações até
`20261207000000` já estão aplicadas na nuvem; ao ligar a CLI ao projeto da nuvem,
marque-as como aplicadas com `npx supabase migration repair --status applied <versão>`
antes de usar `npx supabase db push`.

## Fase 1 · Login e perfis por linha de atuação

Migração `supabase/migrations/20261210000000_fase1_perfis_auditoria.sql`. **Já vale no
ambiente local; na nuvem só depois de aprovada** (ao aplicar, o site publicado passa a
exigir login). O app percebe sozinho qual regra o banco usa: sem a migração, continua
em acesso livre.

| Perfil | O que pode |
|---|---|
| Administração | tudo, inclusive dar e tirar acessos (botão **Acessos**) |
| Coordenação | edita todas as linhas, pessoas, conexões e o fluxo; vê todo o histórico |
| Referência de linha | edita as linhas marcadas para ela e as pessoas dessas linhas; vê o histórico delas |
| Membro | vê tudo e edita a própria ficha (pessoa vinculada ao acesso) |
| Leitura | só vê |

- As regras valem no banco (RLS), não só na tela.
- Entrada por link enviado ao e-mail. No ambiente local, os e-mails chegam em
  http://localhost:54324. O primeiro administrador é `jefersonunb@gmail.com`.
- No primeiro acesso, a pessoa lê o aviso de privacidade e registra ciência.
- **Histórico**: toda inclusão, alteração e exclusão fica registrada (quem, quando, o que
  mudou). Gestores veem tudo; referências veem o das suas linhas na página da linha.
- Ficha com **competências-chave**, **Lattes** e **ORCID** (entram na busca).

## Fase 2 · Projetos, prazos, produtos e arquivos

Migração `supabase/migrations/20261211000000_fase2_projetos_prazos_produtos_arquivos.sql`
(depende da Fase 1). Na página de cada linha de atuação:

- **Projetos**: situação, responsável, período, participantes (de qualquer linha), outras
  linhas envolvidas, marcos e produtos ligados; barra de progresso pelos marcos concluídos.
- **Prazos**: marcos com data, do projeto ou da linha; atrasados em vermelho, próximos
  7 dias em amarelo; marcar como concluído com um clique.
- **Produtos**: tipo, situação e maturidade **TRL 1–9** (ABNT NBR ISO 16290). Os produtos
  que estavam escritos no texto da linha viram registros na migração.
- **Arquivos**: envio para o Storage do Supabase (privado, até 50 MB, abertos por link
  temporário) ou link para SEI, Drive ou site.
- Mesmas regras da Fase 1: a referência edita só as suas linhas; tudo entra no histórico.

## Fase 3 · Equipes e competências

Migração `supabase/migrations/20261217000000_fase3_equipes_competencias.sql`
(depende das Fases 1 e 2). No topo de cada página, três seções: **Início**, **Organograma**
e **Competências**.

- **Início** (`#/inicio`): números gerais, prazos atrasados e dos próximos 30 dias de
  todas as linhas, tabela das linhas (pessoas, projetos, produtos, prazos, cartão),
  maturidade dos produtos (TRL), competências mais citadas e atividade recente
  (coordenação). A linha de quem é referência aparece primeiro.
- **Competências** (`#/competencias`): busca “quem sabe o quê”. Mostra quem declarou a
  competência, em que nível (aprendendo, pratica, referência) e em que linha, e também quem
  só menciona o termo na formação ou nas habilidades. Aponta o conhecimento concentrado
  numa pessoa só e as fichas sem competências.
- **Vocabulário** (coordenação e administração): nomes comuns para as competências, com
  área e descrição; unifica grafias diferentes em todas as fichas de uma vez
  (função `unificar_competencia`).
- **Ficha da pessoa**: competências com nível, com sugestões do vocabulário.
- **Cartão da linha** (página da linha): missão, o que oferece, como pedir apoio e
  contato, editados pela referência; e as competências da equipe.
- **Conexões**: tipo de interação (colaboração, facilitação ou serviço).

## Observações

- **Limite de e-mails**: o servidor de e-mail embutido do Supabase envia poucos links por hora. Com muitas pessoas entrando ao mesmo tempo, configure um SMTP próprio em **Authentication → Emails → SMTP Settings**.
- **Cadastro de contas**: qualquer e-mail pode pedir o link, mas só os autorizados veem dados. Para bloquear até o pedido de link, desative *Allow new users to sign up* em **Authentication → Sign In / Providers** e convide as pessoas em **Authentication → Users → Invite**.
- **Tempo real**: quando alguém salva, a tela das outras pessoas logadas se atualiza sozinha.
- **Excluir uma pessoa** remove as conexões dela, e a equipe que respondia a ela passa a responder ao superior dela.

## Estrutura

```
index.html                  página
manifest.webmanifest, sw.js aplicativo instalável (PWA): nome, ícones e funcionamento sem rede
assets/icones/              ícones do aplicativo
config.js                   endereço e chave pública do Supabase
css/estilo.css              visual
js/app.js                   telas (Início, Organograma, Competências, página da linha, fichas)
js/store.js                 acesso a dados (Supabase ou modo demonstração)
js/icones.js                ícones
js/dicas.js                 textos e janelinhas de ajuda ao passar o mouse
data/seed.js                dados iniciais (modo demonstração)
assets/logo-picaps.png
docs/proposta-e-roteiro.md  proposta, mapa de soluções e roteiro
supabase/migrations/        banco, em ordem (Fases 1, 2 e 3 incluídas)
supabase/schema.sql         esquema original (histórico)
Dockerfile, docker/         imagem do container (nginx)
compose.yaml                container organograma-web na porta 8095
.github/workflows/imagem.yml  publica a imagem em ghcr.io a cada envio
scripts/, .devcontainer/    ambiente de desenvolvimento local
```

Não há etapa de build: é HTML, CSS e JavaScript puros.

## Atualizar o container no computador

A cada envio ao GitHub, a imagem `ghcr.io/jefersonunb/organograma:latest` é refeita. Para o container
pegar a versão nova (no terminal do Docker Desktop):

```
docker pull ghcr.io/jefersonunb/organograma:latest; docker rm -f organograma-web; docker run -d --name organograma-web --restart unless-stopped -p 8095:80 ghcr.io/jefersonunb/organograma:latest
```

Os dados não mudam: ficam no Supabase.
