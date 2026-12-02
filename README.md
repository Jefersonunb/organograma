# PICAPS · Eixos e Conexões

Aplicação web que mostra os **eixos** da equipe e suas **conexões**, com as pessoas de cada eixo em subníveis. Tem também o **fluxo metodológico** de trabalho entre os eixos.

- **Clique num nome** para abrir a ficha da pessoa. Formação e experiência são editáveis, assim como a posição dela no organograma e as conexões. O campo **Bolsa** é restrito às chefias (veja abaixo).
- **Clique num eixo** para abrir o descritivo e os projetos (editáveis), a equipe, as etapas do fluxo em que o eixo atua e as conexões dele.
- **Conexões**: podem ligar dois eixos, duas pessoas, ou uma pessoa a um eixo. Para criar ou apagar, use o botão *Conexões* ou a seção de conexões de cada popup.
- **Fluxo metodológico**: aparece como um anel azul numerado em volta da mandala, separado das conexões, e os eixos ficam dispostos na ordem das etapas. Clicar numa etapa do anel destaca os eixos dela e mostra a descrição logo abaixo da mandala. O botão *Fluxo* muda etapas, ordem e eixos, e a mandala gira junto.
- **Busca por competências:** a caixa de busca procura em nomes, formação e experiência das pessoas e no nome, descritivo e projetos dos eixos, sem diferenciar acentos nem maiúsculas. Com várias palavras (ex.: `python dados`), aparecem só os registros que têm todas; para pessoas, o nome do eixo também conta (ex.: `epidemiologia território`). Os resultados aparecem numa lista com o trecho encontrado destacado e ficam acesos no mapa. O campo Bolsa nunca entra na busca.
- **Acesso livre (configuração atual):** qualquer pessoa com o link vê e edita, sem login. O campo **Bolsa** continua cifrado com a senha das chefias.
- **Acesso restrito (opcional):** só os e-mails autorizados entram, com login por link enviado ao e-mail. Veja "Voltar a restringir o acesso", abaixo.

Os dados iniciais foram transcritos do quadro da equipe de 30/11/2026. Os itens marcados *(a confirmar)* vieram de uma leitura incerta do quadro. O fluxo metodológico é uma **proposta inicial** e pode ser editado.

---

## Campo Bolsa: restrito às chefias

O campo **Bolsa** de todas as pessoas é protegido por uma **senha das chefias**, separada do login.

- **Definir a senha:** uma chefia, na primeira vez, clica em **Chefias** no topo e define a senha. Quem desenvolve ou administra o sistema não participa e não conhece essa senha.
- **Cifrado no navegador:** o valor é cifrado com AES-256-GCM, com chave derivada da senha (PBKDF2-SHA256, 600 mil iterações), antes de sair do computador. O banco guarda só o texto cifrado, então nem o desenvolvedor nem quem administra o Supabase consegue ler as bolsas.
- **Desbloquear:** na ficha da pessoa, ou em **Chefias**, a chefia digita a senha e vê e edita o campo até bloquear ou fechar a página.
- **Valor mensal e custo por eixo:** o campo Bolsa tem uma descrição e um **valor mensal (R$)**. Na mandala, abaixo do nome de cada eixo, aparecem o número de membros e o custo mensal do eixo (soma dos valores mensais das bolsas). O custo só aparece com o campo Bolsa desbloqueado; bloqueado, aparece "custo restrito às chefias".
- **Trocar a senha:** fica em **Chefias**, já desbloqueado. Todas as bolsas são cifradas de novo.
- **Senha perdida:** as bolsas não podem ser recuperadas por ninguém. Guarde a senha num cofre de senhas e com mais de uma chefia.
- **Limites:**
  - Quem tem acesso ao banco consegue *apagar* um valor cifrado, mas não lê-lo nem forjá-lo.
  - Quem controla o código do site poderia, em tese, alterá-lo para capturar a senha. Se isso for uma preocupação, alguém de confiança das chefias deve revisar as atualizações do código.

Em instalações já existentes, rode uma vez `supabase/migracao-002-cofre.sql` no SQL Editor. Instalações novas já recebem essa parte pelo `schema.sql`.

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

## Observações

- **Limite de e-mails**: o servidor de e-mail embutido do Supabase envia poucos links por hora. Com muitas pessoas entrando ao mesmo tempo, configure um SMTP próprio em **Authentication → Emails → SMTP Settings**.
- **Cadastro de contas**: qualquer e-mail pode pedir o link, mas só os autorizados veem dados. Para bloquear até o pedido de link, desative *Allow new users to sign up* em **Authentication → Sign In / Providers** e convide as pessoas em **Authentication → Users → Invite**.
- **Tempo real**: quando alguém salva, a tela das outras pessoas logadas se atualiza sozinha.
- **Excluir uma pessoa** remove as conexões dela, e a equipe que respondia a ela passa a responder ao superior dela.
- **Bolsas digitadas antes da senha das chefias existir** são cifradas automaticamente quando a senha é definida.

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
supabase/migracao-002-cofre.sql   cofre do campo Bolsa (instalações existentes)
supabase/migracao-003-acesso-livre.sql   libera ver e editar sem login
js/cofre.js           criptografia do campo Bolsa
```

Não há etapa de build: é HTML, CSS e JavaScript puros.

Para testar localmente, rode `python3 -m http.server` nesta pasta e abra `http://localhost:8000`.
