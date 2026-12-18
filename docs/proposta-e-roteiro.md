# Organograma PICAPS — nova proposta e mapa de soluções

18 de dezembro de 2026 · Jeferson Martins De Castro

> Cópia do documento de trabalho, que tem os diagramas. Para editar ou comentar, use o documento original.

## Resumo

A aplicação deixa de ser só um organograma e passa a ser o **painel de trabalho do PICAPS**: quem somos (pessoas e competências), o que fazemos (linhas, projetos, processos) e o que entregamos (produtos e tecnologias, com maturidade). Em vez de competir com sistemas grandes, ela se conecta ao que a Fiocruz já tem e traz boas ideias de ferramentas existentes.

As seis mudanças principais:

1. **Organograma vira Equipes.** Cada linha de atuação ganha um cartão: missão, entregas, responsáveis, como pedir apoio e com quem colabora (ideia do “Team API”, do método Team Topologies).
2. **Mapa de competências.** Busca de “quem sabe o quê”, com perfis alimentados pelo Lattes (via Base Lattes Fiocruz) e pelo ORCID, sem redigitar.
3. **Portfólio com duas réguas.** Cada produto mede a maturidade tecnológica (TRL 1–9) e a prontidão social (SRL 1–9), essencial para tecnologias sociais.
4. **Projetos e processos.** Projetos com marcos, painel de prazos e fluxos de trabalho com responsáveis. O SEI continua sendo o registro oficial: a aplicação só aponta para o processo.
5. **Rede e parceiros.** As conexões entre linhas viram um mapa de colaboração que inclui parceiros externos e territórios.
6. **Base técnica leve.** A aplicação roda num container próprio (organograma-web) e no site publicado, com ambientes separados de testes e de produção.

## Ponto de partida

As Fases 1, 2 e 3 estão no ar desde 17 de dezembro de 2026: o site publicado e o container exigem login e já têm projetos, prazos, produtos, competências e o painel Início.

| O que existe | Onde está |
| --- | --- |
| Mandala, mosaico proporcional e quadro do fluxo; página de cada linha; busca por nome e por competências | Site publicado e container, com login |
| Fase 1: login, cinco perfis por linha, histórico de alterações, aviso de privacidade | No ar desde 17/12/2026 |
| Fase 2: projetos, prazos, produtos com TRL, arquivos | No ar desde 17/12/2026 |
| Fase 3: painel Início, mapa de competências com níveis, vocabulário comum, cartão da linha, tipo de interação nas conexões | No ar desde 17/12/2026 |
| Container organograma-web (nginx, cerca de 3,5 MB de memória, porta 8095) | Imagem publicada em ghcr.io/jefersonunb/organograma a cada envio ao GitHub |
| Equipe técnica: Jeferson (dono) e Fernanda (convidada no GitHub e no Supabase) | Convites aguardando aceite |

**O que falta:** processos de trabalho além das seis etapas do fluxo; parceiros externos e territórios; indicadores; dados de currículo sem redigitar; e a definição de quem decide o quê.

## Mapa de soluções existentes

Nenhuma solução pronta cobre equipe, competências, projetos e tecnologias sociais juntos. Por isso, o melhor caminho é **integrar** o que a Fiocruz já mantém e **se inspirar** no resto. “Integrar” = trocar dados ou encaminhar; “inspirar” = copiar a ideia, não o sistema.

| Solução | O que faz bem | O que acrescenta ao PICAPS | Caminho |
| --- | --- | --- | --- |
| [Portfólio de Inovação da Fiocruz](https://agenciagov.ebc.com.br/noticias/202402/fiocruz-lanca-versao-em-ingles-do-portfolio-de-inovacao) (Gestec/VPPIS) | Vitrine de tecnologias para parcerias e licenciamento, alimentada pelos NITs das unidades | Destino dos produtos maduros do PICAPS; campos compatíveis com o portfólio | Integrar, via NIT de Brasília |
| [Base Lattes Fiocruz](https://www.observatorio.fiocruz.br/sites/default/files/2026-08/Metodologia_Projetos_de_Pesquisa_Lattes_padronizada.pdf) (Cogetic) e [Observatório CT&I em Saúde](https://www.observatorio.fiocruz.br/sites/default/files/2025-08/producao-cientifica-metodologia_2025_0.pdf) | Importa currículos Lattes institucionais; painéis de produção e projetos | Formação, projetos e produção sem redigitar | Integrar (pedir acesso) |
| [Extrator Lattes](https://www.gov.br/pt-br/servicos/obter-acesso-ao-extrator-da-plataforma-lattes) (CNPq) | Extração institucional de currículos para ICTs | Alternativa se a base da Fiocruz não estiver disponível | Integrar |
| [ORCID – API pública](https://info.orcid.org/pt/o-que-%C3%A9-orcid/Servi%C3%A7os/API-p%C3%BAblica/) | Login com ORCID e leitura de dados públicos, gratuita para uso não comercial | Completar perfis; login alternativo | Integrar |
| [BrCris](https://brcris.ibict.br/about) (IBICT) | Reúne Lattes, OpenAlex, INPI e outras bases; já integrou o Observatório da Fiocruz | Modelo de dados pesquisador – projeto – produto | Inspirar |
| [VIVO](https://wiki.lyrasis.org/x/l4d7Bg) e [Profiles RNS](https://profiles.catalyst.harvard.edu/) | Perfis de pesquisadores e busca de especialistas, código aberto | “Quem sabe o quê” e perfis públicos opcionais | Inspirar |
| [ChartHop](https://www.charthop.com/platform/why-charthop) | Organograma vivo com camadas de dados, mapa de papéis e habilidades | Camadas no organograma (competência, projeto, vínculo) | Inspirar |
| [OpenProject](https://www.openproject.org/blog/public-sector-project-management-case-studies/) | Projetos e portfólio para o setor público, código aberto (Gantt, wiki, reuniões) | Hierarquia portfólio → programa → projeto; atas de reunião | Inspirar; integrar se a Fiocruz adotar |
| [Plane](https://plane.so/open-source) | Projetos com quadro kanban, ciclos e módulos; auto-hospedável em Docker | Quadro de tarefas por projeto | Inspirar |
| [ITONICS, HYPE, Wazoku](https://www.sourceforge.net/software/compare/HYPE-Innovation-vs-ITONICS) | Gestão da inovação: funil de ideias, avaliação, portfólio (pagos) | Funil ideia → entrega e critérios de avaliação | Inspirar |
| [Decidim / Brasil Participativo](https://decidim.org/pt-BR/) | Participação e processos participativos, código aberto, usado pelo governo federal | Escuta de territórios e comunidades | Integrar por link |
| [Transforma!](https://www.undp.org/pt/node/416906) (Fundação BB) | Banco público de tecnologias sociais certificadas | Visibilidade e certificação das tecnologias sociais | Integrar (inscrição) |
| [Kumu](https://www.kumu.io) | Mapas de sistemas, atores e redes | Mapa de colaboração com parceiros externos | Inspirar |
| [Team Topologies – Team API](https://github.com/TeamTopologies/Team-API-template) | Cartão de cada equipe e três modos de interação | Cartão da linha; tipo de interação em cada conexão | Inspirar |
| [SRL – Innovation Fund Denmark](https://www.blogs.uni-mainz.de/research/files/2019/03/societal_readiness_levels_-_srl.pdf) | Escala 1–9 de prontidão social de uma solução | Segunda régua ao lado da TRL | Inspirar |
| [Login gov.br](https://www.gov.br/conecta/catalogo/apis/brasil-cidadao-login-unico) e [Padrão Digital de Governo](https://www.serpro.gov.br/menu/noticias/noticias-2024/design-system-4.0) | Login único do governo; componentes acessíveis | Login institucional futuro; acessibilidade | Integrar (depende de adesão) |

## Nova proposta

**Propósito:** um lugar só para ver e organizar quem faz o quê no PICAPS, como o trabalho flui e o que ele entrega ao SUS e aos territórios.

| Público | O que precisa |
| --- | --- |
| Coordenação | Visão geral, prazos em risco, maturidade dos produtos, quem pode ser alocado |
| Referências de linha | Gerir a equipe, os projetos, os prazos e os arquivos da sua linha |
| Membros | Atualizar a própria ficha, achar quem sabe o quê, ver o que vence |
| NIT de Brasília e Gestec | Produtos maduros com as informações do Portfólio de Inovação |
| Público externo (opcional) | Vitrine do que o PICAPS faz e entrega, sem dados pessoais |

**Princípios**

- **Conectar, não duplicar:** o SEI segue como registro oficial, o Lattes como currículo e o Portfólio da Fiocruz como vitrine institucional.
- **Dados pessoais mínimos:** só o necessário para o trabalho, com perfis de acesso e histórico (LGPD).
- **Atualizar uma vez:** cada informação tem um dono e um lugar.
- **Leve e aberto:** roda num container pequeno, com código aberto e padrões públicos.

## Nova estrutura

A aplicação se organiza em seis módulos, com um painel na entrada e uma base comum de acesso, histórico e privacidade.

*Diagram: Seis módulos sobre uma base comum, com o painel na entrada (estrutura da aplicação · painel, 6 módulos, base comum)*

O que já existe muda de lugar sem se perder: a mandala, o mosaico e o quadro passam para Equipes; a página de cada linha reúne os seis módulos filtrados por aquela linha; a busca vira a porta de Competências.

## Modelo de dados

O banco tem doze tabelas no ar; faltam sete das propostas, todas ligadas a uma linha de atuação para valer as mesmas regras de acesso.

| Tabela | O que guarda | Situação |
| --- | --- | --- |
| linhas (eixos), pessoas, conexões, etapas do fluxo | Estrutura da equipe e do fluxo | No ar |
| acessos, histórico | Perfis por linha e registro de alterações | No ar (Fase 1) |
| projetos, marcos, produtos, arquivos | Trabalho e entregas de cada linha | No ar (Fase 2) |
| competências + pessoa\_competência | Vocabulário comum de competências e o nível de cada pessoa | No ar (Fase 3): vocabulário em tabela, nível guardado na ficha |
| avaliações de maturidade | Histórico de TRL e SRL de cada produto, com data e evidência | Nova |
| ideias | Entrada do funil: problema, proposta, quem propôs, decisão | Nova |
| processos + etapas do processo | Fluxos de trabalho com responsável e prazo típico por etapa | Nova |
| parceiros | Organizações, redes e territórios com quem cada linha trabalha | Nova |
| reuniões + decisões | Pauta, participantes e o que foi decidido, ligados a projetos | Nova |
| cartão da linha | Missão, serviços oferecidos, como pedir apoio (campos na linha) | No ar (Fase 3) |

## Integrações

As integrações mais valiosas são com sistemas da própria Fiocruz; quase todas dependem de um pedido formal, não de programação.

| Sistema | Para quê | Como | Depende de |
| --- | --- | --- | --- |
| Base Lattes Fiocruz | Formação, projetos e produção das pessoas | Consulta periódica à base da Cogetic | Autorização da Cogetic |
| Extrator Lattes (CNPq) | O mesmo, se a base da Fiocruz não for liberada | Habilitação institucional (Resolução CNPq 01/2023) | Pedido da Fiocruz como ICT |
| ORCID | Dados públicos e login alternativo | API pública, credencial gratuita | Cadastro da aplicação no ORCID |
| Portfólio de Inovação | Levar produtos maduros à vitrine da Fiocruz | Ficha do produto exportada para o NIT | Acordo com o NIT de Brasília |
| Arca | Ligar produtos e relatórios ao repositório | Link permanente (handle) no produto | Nada |
| SEI | Processos oficiais | Número e link do processo no projeto | Nada |
| Login gov.br | Login com a conta gov.br | OpenID Connect | Adesão da Fiocruz ao Login Único |
| Transforma! | Certificar e divulgar tecnologias sociais | Inscrição no Prêmio Fundação BB | Edital aberto |
| Brasil Participativo | Escuta de territórios | Link para o processo participativo | Parceria com a Secretaria-Geral |

## Arquitetura e ambientes

A aplicação é só a interface: dados, login, arquivos e regras de acesso ficam no Supabase, por isso o mesmo app roda no site publicado e no container.

*Diagram: O app é leve; dados, login e regras ficam no Supabase (arquitetura · app, Supabase, GitHub e integrações)*

O container organograma-web usa cerca de 3,5 MB de memória, contra os 2 a 3 GB do banco local que não coube no computador. Por isso, a recomendação é um segundo projeto gratuito no Supabase para testes, e o container no computador apontando para ele.

## Roteiro

O roteiro tem cinco fases; as três primeiras estão no ar desde 17 de dezembro de 2026, e a próxima é a Fase 4, processos e produtos.

| Fase | O que entrega | Situação |
| --- | --- | --- |
| 1 · Acesso seguro | Login por e-mail, perfis por linha, histórico de alterações, aviso de privacidade | No ar desde 17/12/2026 |
| 2 · Trabalho da linha | Projetos com marcos, painel de prazos, produtos com TRL, arquivos e links | No ar desde 17/12/2026 |
| 3 · Equipes e competências | Cartão da linha, vocabulário de competências, busca quem sabe o quê, painel Início | No ar desde 17/12/2026 |
| 4 · Processos e produtos | Fluxos de trabalho, reuniões e decisões, régua SRL, funil de ideias, ficha para o NIT | Próxima |
| 5 · Rede e integrações | Parceiros e territórios, mapa de colaboração, Lattes e ORCID, login gov.br, vitrine | Depende do acesso à Base Lattes Fiocruz e do acordo com o NIT de Brasília |

Cada fase é testada primeiro no ambiente de testes e só depois aplicada na nuvem. As datas dependem das decisões abaixo e de quantas pessoas trabalham no código.

## Decisões da coordenação

Oito decisões destravam o roteiro; a aplicação no banco da nuvem já foi feita, e as duas primeiras seguem abertas para ajustar perfis e visibilidade.

- [ ] Quem fica em cada perfil, principalmente a referência de cada linha
- [ ] Quais dados das pessoas todos veem e quais só a coordenação vê
- [x] Aplicar as Fases 1 e 2 no banco da nuvem (o site passa a exigir login)
- [ ] Criar o projeto de testes (homologação) no Supabase
- [ ] Pedir à Cogetic acesso à Base Lattes Fiocruz (ou pedir o Extrator Lattes ao CNPq)
- [ ] Combinar com o NIT de Brasília o caminho dos produtos até o Portfólio de Inovação
- [ ] Adotar a SRL ao lado da TRL para avaliar os produtos
- [ ] Ter ou não uma vitrine pública do PICAPS, sem dados pessoais

## Fontes

- [Fiocruz lança versão em inglês do Portfólio de Inovação – Agência Gov](https://agenciagov.ebc.com.br/noticias/202402/fiocruz-lanca-versao-em-ingles-do-portfolio-de-inovacao)
- [Portfólio Integrado de Inovação e Sistema Gestec-NIT – Icict](https://www.icict.fiocruz.br/print/6655)
- [Metodologia: Projetos de Pesquisa Lattes (Base Lattes Fiocruz) – Observatório CT&I em Saúde](https://www.observatorio.fiocruz.br/sites/default/files/2026-08/Metodologia_Projetos_de_Pesquisa_Lattes_padronizada.pdf)
- [Metodologia: Painel de produção científica – Observatório CT&I em Saúde](https://www.observatorio.fiocruz.br/sites/default/files/2025-08/producao-cientifica-metodologia_2025_0.pdf)
- [Extrator Lattes – gov.br](https://www.gov.br/pt-br/servicos/obter-acesso-ao-extrator-da-plataforma-lattes)
- [ORCID – API pública](https://info.orcid.org/pt/o-que-%C3%A9-orcid/Servi%C3%A7os/API-p%C3%BAblica/)
- [BrCris – IBICT](https://brcris.ibict.br/about)
- [VIVO – Lyrasis](https://wiki.lyrasis.org/x/l4d7Bg)
- [Profiles RNS – Harvard Catalyst](https://profiles.catalyst.harvard.edu/)
- [ChartHop](https://www.charthop.com/platform/why-charthop)
- [OpenProject no setor público](https://www.openproject.org/blog/public-sector-project-management-case-studies/)
- [Plane – edição de código aberto](https://plane.so/open-source)
- [HYPE Innovation vs ITONICS – SourceForge](https://www.sourceforge.net/software/compare/HYPE-Innovation-vs-ITONICS)
- [Decidim](https://decidim.org/pt-BR/) e [Brasil Participativo no comitê Decidim – Agência Gov](https://agenciagov.ebc.com.br/noticias/202511/brasil-participativo-integra-comite-internacional-de-democracia-digital)
- [Prêmio e plataforma Transforma! – PNUD](https://www.undp.org/pt/node/416906)
- [Kumu](https://www.kumu.io)
- [Team API template – Team Topologies](https://github.com/TeamTopologies/Team-API-template)
- [Societal Readiness Levels – Innovation Fund Denmark](https://www.blogs.uni-mainz.de/research/files/2019/03/societal_readiness_levels_-_srl.pdf)
- [Acesso gov.br – Conecta](https://www.gov.br/conecta/catalogo/apis/brasil-cidadao-login-unico)
- [Padrão Digital de Governo 4.0 – Serpro](https://www.serpro.gov.br/menu/noticias/noticias-2024/design-system-4.0)
