# PICAPS · Eixos e Conexões

Aplicação web que mostra os **eixos** da equipe e suas **conexões**, com as pessoas de cada eixo em subníveis. Tem também o **fluxo metodológico** de trabalho entre os eixos.

- **Clique num nome** para abrir a ficha da pessoa. Formação e experiência são editáveis, assim como a posição dela no organograma e as conexões.
- **Clique num eixo** para abrir o descritivo e os projetos (editáveis), a equipe, as etapas do fluxo em que o eixo atua e as conexões dele.
- **Conexões**: podem ligar dois eixos, duas pessoas, ou uma pessoa a um eixo. Para criar ou apagar, use o botão *Conexões* ou a seção de conexões de cada popup.
- **Fluxo metodológico**: aparece como um anel azul numerado em volta da mandala, separado das conexões, e os eixos ficam dispostos na ordem das etapas. Clicar numa etapa do anel destaca os eixos dela e mostra a descrição logo abaixo da mandala. O botão *Fluxo* muda etapas, ordem e eixos, e a mandala gira junto.
- **Linhas de atuação:** o que antes se chamava "eixo" agora aparece na interface como **linha de atuação** (no banco, as tabelas e colunas continuam com o nome `eixos`/`eixo_id`).
- **Mandalas-satélite:** linhas de atuação que não fazem parte de nenhuma etapa do fluxo metodológico (hoje Inovação e Administrativo) aparecem como mandalas independentes à direita da principal, ligadas ao conjunto por uma faixa. Para levar um eixo para a mandala principal, inclua-o numa etapa em **Fluxo**.
- **Nomes com eixo indefinido:** pessoas sem eixo não aparecem no mapa; ficam listadas abaixo dele. Clique no nome para abrir a ficha e escolher o eixo.
- **Ficha:** Formação, Habilidades e competências e Atuação CTIS.
- **Modos de visualização:** a caixa "Visualização", no topo do painel do mapa, alterna entre **Mandala**, **Mosaico proporcional** (área de cada linha proporcional à equipe, com os nomes quando cabem) e **Quadro do fluxo** (colunas = etapas do fluxo, com as conexões entre linhas e as pontes em dourado). A escolha fica lembrada no navegador. Em todos os modos, clicar numa linha abre a página dela, e clicar numa pessoa abre a ficha.
- **Página de cada linha de atuação:** clicar numa linha (no mapa ou na busca) abre a página dela (`#/linha/<id>`), com visão geral (membros, % do total, subequipes, linhas conectadas, referência e etapas do fluxo), descritivo, equipe com ferramentas de gestão (filtro, edição de fichas, inclusão de pessoas, inclusive abaixo de um chefe, e indicador de perfis preenchidos), produtos e conexões. Projetos, prazos e arquivos estão marcados como "em construção".
- **Busca por competências:** a caixa de busca procura em nomes, formação e experiência das pessoas e no nome, descritivo e produtos dos eixos, sem diferenciar acentos nem maiúsculas. Com várias palavras (ex.: `python dados`), aparecem só os registros que têm todas; para pessoas, o nome do eixo também conta (ex.: `epidemiologia território`). Os resultados aparecem numa lista com o trecho encontrado destacado e ficam acesos no mapa.
- **Acesso livre (configuração atual):** qualquer pessoa com o link vê e edita, sem login.
- **Acesso restrito (opcional):** só os e-mails autorizados entram, com login por link enviado ao e-mail. Veja "Voltar a restringir o acesso", abaixo.

Os dados iniciais foram transcritos do quadro da equipe de 30/11/2026. Os itens marcados *(a confirmar)* vieram de uma leitura incerta do quadro. O fluxo metodológico é uma **proposta inicial** e pode ser editado.

---

Informações de bolsa e custo foram retiradas da aplicação (dezembro de 2026). A coluna `bolsa` e a tabela `cofre` continuam no banco, sem uso pela aplicação.

## Voltar a restringir o acesso

Hoje o site está em **acesso livre**, definido por `ACESSO_LIVRE: true` em `config.js` e pela migração `supabase/migracao-003-acesso-livre.sql`. Para voltar a exigir login:

1. No Supabase (SQL Editor), rode de novo as partes "3) Quem pode o quê" e "5) Cofre" de `supabase/schema.sql`.
2. Em `config.js`, troque para `ACESSO_LIVRE: false` e publique.

Com acesso livre, qualquer pessoa que tiver o link pode alterar ou apagar dados. Compartilhe o link só com quem deve usar a ferramenta.

## Como funciona a segurança

O GitHub Pages publica só o código da página, que é público. **Nenhum dado fica no GitHub.**

Nomes, fichas, conexões e fluxo ficam no banco do Supabase. O banco só entrega e aceita dados de quem fez login com um e-mail da tabela `autorizados` (as regras estão em `supabase/schema.sql`). Quem abre o site sem login, ou com um e-mail fora da lista, não vê nada.

A chave `anon` do arquivo `config.js` é pública por natureza; o que protege os dados são essas regras. **Nunca** coloque a chave `service_role` no site.

---

## Instalação (uma vez, cerca de 15 minutos)

### 1. Criar o projeto no Supabase

1. Crie uma conta e um projeto em <https://supabase.com> (o plano gratuito basta).
2. No projeto, abra **SQL Editor → New query**.
3. Abra `supabase/schema.sql` e **confira o e-mail de quem vai administrar (hoje: jefersonunb@gmail.com)**. Cole o arquivo no editor e clique em **Run**.
4. Numa nova query, cole `supabase/seed.sql` e clique em **Run**. Isso carrega eixos, pessoas, conexões e fluxo.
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
- **Redirect URLs**: adicione o mesmo endereço.

Sem isso, o link do e-mail volta para o endereço errado.

### 5. Autorizar pessoas

Entre com o e-mail de administrador. Clique em **Usuários** no topo, informe o e-mail da pessoa e clique em **Autorizar**. Ela entra com o próprio e-mail e recebe um link de acesso.

Também é possível autorizar direto no banco:

```sql
insert into public.autorizados (email, admin) values ('pessoa@exemplo.org', false);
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
index.html            página
config.js             endereço e chave pública do Supabase
css/estilo.css        visual
js/app.js             mapa, popups, conexões, fluxo
js/store.js           acesso a dados (Supabase ou modo demonstração)
js/icones.js          ícones dos eixos
data/seed.js          dados iniciais (modo demonstração)
assets/logo-picaps.png
supabase/schema.sql   tabelas e regras de acesso
supabase/seed.sql     dados iniciais para o banco
supabase/migracao-002-cofre.sql   cofre do antigo campo Bolsa (sem uso)
supabase/migracao-003-acesso-livre.sql   libera ver e editar sem login
```

Não há etapa de build: é HTML, CSS e JavaScript puros.

Para testar localmente, rode `python3 -m http.server` nesta pasta e abra `http://localhost:8000`.
