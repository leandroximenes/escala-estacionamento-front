# Frontend: Escala Estacionamento

Leia também o `../CLAUDE.md` (visão geral e convenções comuns).

## Stack

- **React 19 + Vite + TypeScript**, como **PWA instalável no celular**.
- PWA via **`vite-plugin-pwa`**: o manifest e o service worker (Workbox) são
  gerados no build, a partir de `vite.config.ts`. Não existe `manifest.json`
  nem `sw.js` escritos à mão.
- Rotas: **React Router** com `BrowserRouter` (URLs limpas, ex.: `/status`). Recarregar
  funciona porque o servidor de produção (`serve -s`) devolve o `index.html` para
  qualquer rota, e o Vite faz o mesmo em dev.
- Lint: **oxlint** (`.oxlintrc.json`).
- Telas: ver a seção "Telas" abaixo.

## Telas

Os nomes da primeira coluna são os que usamos na conversa para falar de cada tela.

> **Mantenha esta tabela atualizada.** Toda change que cria, renomeia, move ou remove uma
> tela (rota, arquivo ou nome) atualiza esta tabela na mesma change. Ao arquivar, confira
> se ela bate com o `App.tsx`. O comportamento detalhado de cada tela fica nas specs
> (`../openspec/specs/`); aqui ficam só o nome, a rota, o arquivo e o que a tela tem.

| Nome | Rota | Arquivo | Quem vê | O que tem |
|---|---|---|---|---|
| **Home** | `/` | `HomePage` | todos | Deslogada: logo, "Entrar com Google" e a versão do app. Logada: foto, nome, menu ☰ por papel (a versão fica no fim), pedidos de troca (recebidos, com "Aceitar" e "Recusar", e feitos, com "Cancelar" ou o resultado e "Entendi") a mensagem ao voluntário ("Você vai servir:" com os dias, ou "Você já serviu este mês.", com uma frase sorteada; as frases ficam em `components/homePhrases.ts`) e as próximas escalas, com os times de todos do próximo dia com evento até o fim do mês dele |
| **Cadastro** | `/cadastro` | `ProfilePage` | logado sem cadastro | Primeiro só o WhatsApp; com o número completo, busca o pré-cadastro e mostra nome, nascimento e sexo (preenchidos ou em branco) |
| **Meus dados** | `/meus-dados` | `ProfilePage` | logado | Barra do topo com início e "Voltar"; nome, nascimento, sexo e WhatsApp, para alterar depois |
| **Minha disponibilidade** | `/disponibilidade` | `AvailabilityListPage` | logado | Todos os formulários, com selo "Em breve", "Pendente", "Respondido" ou "Encerrado"; o dispensado vê só a mensagem de dispensa |
| **Responder formulário** | `/disponibilidade/:monthId` | `AvailabilityFormPage` | logado | "Pode servir em todos?" (Sim/Não), domingos agrupados com "Não posso", eventos "Especial", perguntas extras, aviso de que a resposta vale para os dois quando a pessoa serve em dupla; fora da votação, só visualização; o dispensado vê só a mensagem de dispensa |
| **Escala do mês** | `/escala-do-mes` | `MonthSchedulePage` | logado | Item do menu de todos: um mês por vez, entre todos os com escala oficial, abrindo no atual (botões ‹ ›), com todos os eventos, o mínimo e o atual de pessoas em cada um (com aviso quando falta gente) e os times ("Sem coordenador" quando falta); sem quem ficou de fora |
| **Trocar escala** | `/trocar`, `/trocar?evento=<id>` | `SwapPage` | logado | Item do menu de todos: 1) escolher um dia meu que ainda não começou (ou ver o pedido aberto dele); 2) aviso em destaque para combinar antes pelo WhatsApp ("Ciente…" ou "Cancelar"), sem a lista; 3) quem pode ir no lugar e, em "Trocar com outro dia", os outros eventos do mês com quem pode trocar, cada pessoa com WhatsApp; "Solicitar troca" a uma só pessoa, com confirmação; depois, "Avisar" pelo WhatsApp |
| **Equipe** | `/equipe` | `AdminPage` | admin | Lista de usuários: barra da situação (verde ativo, amarela dispensado, cinza inativo), foto, nome ("ainda não entrou" nos pré-cadastrados), editar e WhatsApp |
| **Editar usuário** | `/equipe/:id` | `UserEditPage` | admin | Papel, acesso ao app, "Na escala" (dispensa), "Pode coordenar", "Preferência de time" e "Serve junto com" (a dupla, só para quem está ativo), gravação imediata; "Voltar" e "Concluir" no pé, que só levam à Equipe; desligar quem tem par pede confirmação |
| **Lista de formulários** | `/meses` | `MonthsPage` | admin | Título "Formulários", botão "+ Novo formulário" e um item por mês |
| **Formulário do mês** (criar/editar) | `/meses/novo`, `/meses/:id/editar` | `MonthFormPage` | admin | Mês/ano, início e término da votação, perguntas extras |
| **Detalhe do formulário** | `/meses/:id` | `MonthPage` | admin | Um cartão: parte Detalhes (votação, perguntas, "Editar formulário"), linha divisória, parte Eventos ("+ Adicionar evento") |
| **Formulário de evento** (criar/editar) | `/meses/:id/eventos/novo`, `/meses/:id/eventos/:eventId` | `EventFormPage` | admin | Nome, dia, chegada e saída |
| **Pendências** | `/pendencias` | `PendingPage` | admin | Uma sanfona por tipo, com o total sempre visível ("Trocas aguardando" e "Times sem coordenador" começam abertas): "Trocas aguardando" (só se houver): os dois nomes, com o solicitante marcado, os eventos, WhatsApp, "Aceitar" e "Recusar"; "Times sem coordenador" (só se houver): tocar no evento abre Editar time; um bloco por formulário em votação: "Votação até DD/MM · faltam N" e quem não respondeu, com WhatsApp e mensagem de cobrança pronta; depois, "Cadastro não finalizado" |
| **Regras da escala** | `/regras` | `RulesPage` | admin | Seções numeradas "Apenas para a próxima escala" (em destaque, só se houver) e "Regras gerais", com menções em destaque e "alterada em … por …"; "Desativadas" recolhida. "+ Adicionar regra" e "Editar" abrem o Formulário de regra |
| **Formulário de regra** (criar/editar) | `/regras/nova`, `/regras/:id/editar` | `RuleFormPage` | admin | Texto com menções `@` (popup de pessoas acima do texto), contador N/1000, "Apenas para a próxima escala" e as pessoas citadas; ao salvar, volta para `/regras` |
| **Gerar escala** | `/escala` | `ScheduleListPage` | admin | Item "Gerar escala" (✨) do menu: formulários do mais recente para o mais antigo, com o selo "Rascunho" ou "Escala montada" (e "Montada em DD/MM") ou "Não montada"; tocar abre o Passo a passo da escala |
| **Passo a passo da escala** | `/escala/:monthId?p=1..4` | `ScheduleWizardPage` | admin | 4 etapas, com avançar e voltar livres; sem `?p=` abre onde parou (rascunho manual → 3, escala montada → 4, algoritmo gerando ou com falha → 3, senão 1): a barra do topo é um fluxo, com ✓ nas etapas feitas, a atual em azul, e a 3ª aberta em três caminhos (📥 Importada, 🤖 Algoritmo, ✍️ Manual), com o do mês em destaque: 1) Pendentes: quem não respondeu, com botão "Não pode" por linha (sem confirmação); 2) Disponíveis: por evento, disponíveis e quantos coordenam; 3) Montagem: sem escala, a escolha "Algoritmo" ou "Manual"; no manual, "Começar a montar" e depois os eventos com "Editar" (abre Editar time); em qualquer rascunho, o aviso com "Trocar forma de montagem para algoritmo" ou "Trocar forma de montagem para manual" (exclui o rascunho, com confirmação, e volta à escolha, já no outro caminho); no algoritmo, regras "Valem sempre" e "Só nesta escala" e um quadro com a única ação (gerar algoritmo, gerar complemento, gerando, falhou com motivo, pronto sem custo, ou, com a escala montada, o algoritmo usado nela e as regras que ele leu); 4) Resultado: "Montar a escala" (só enquanto não foi montada), os times (com o mínimo e o atual de cada um) ou erros detalhados; o selo "Rascunho", com "Editar" nos eventos, "Tornar oficial" (avisa o que falta, sem impedir) e "Excluir rascunho", os dois com confirmação, ou o selo "Oficial"; "Fora da escala" com "O par não pôde servir", "Não responderam", "Não terminaram o cadastro" e "Dispensados" |
| **Ajustar escala** | `/ajustar-escala`, `?mes=AAAA-MM` | `MonthSchedulePage adjust` | admin | Item "Ajustar escala" (✏️) do menu: a "Escala do mês" com "Editar" (abre Editar time) em cada evento que não terminou; só mostra os meses com escala oficial |
| **Editar time** | `/ajustar-escala/:eventId`, `?de=pendencias`, `montagem` ou `resultado` | `TeamEditPage` | admin | Dois cartões: o do evento, com "Editar evento" (abre o formulário do evento na própria tela, no lugar do time, com "Salvar evento" e "Cancelar"); e o do time, com a linha "Mínimo" e "Atual" (com aviso abaixo do mínimo), "Adicionar pessoas" (marca várias com checkbox e confirma no pé da lista) e, dentro dele, o coordenador ("Escolher" ou "Mudar", entre os integrantes) e os integrantes, com "Trocar" e "Remover" (com confirmação) por pessoa; a lista de quem pode entrar tem os filtros "Não foi escalado no mês", "Pode neste dia" e "Pode coordenar" (e "Folgou mês passado", só anunciado como "Em breve"), com a contagem no mesmo quadro, e a sanfona "Legenda dos ícones", com um checkbox por ícone que só mostra ou esconde o ícone; cada pessoa traz quantas vezes serve no mês, ao lado do nome, ícones (pode ou não neste dia, pode coordenar, não foi escalada no mês, falta de resposta, cadastro não terminado) e, em texto, em que eventos já serviu ou vai servir e com quem serve junto (sem impedir). Ao trocar por quem já serve em outro evento, pergunta se os dois trocam de lugar. Vale na hora; "Concluir" e "Voltar" levam às Pendências, à etapa de Gerar escala (Montagem ou Resultado) ou a Ajustar escala, no mês do evento |
| **Guia de estilo** | `/guia-de-estilo` | `StyleGuidePage` | admin | Item "Guia de estilo" (🎨) do menu: os temas com as quatro cores e "Em uso"; "Experimentar cores soltas" (primary e secondary de uma lista pronta); os exemplos com os componentes do app, que mudam só ali; onde usar cada cor; e "Aplicar para todos", preso no pé, com confirmação (mostra a mensagem que as pessoas vão ler) |
| **Volta do login** | `/login/callback` | `LoginCallbackPage` | — | Recebe a volta do Google; sem interface própria |
| **Status** | `/status` | `StatusPage` | qualquer um | Status da API e do banco (sem link: só digitando a URL) |

Vocabulário: na interface, **escala** é só o resultado final (quem serve em cada dia e horário).
O que o admin monta por mês é o **formulário** (eventos, votação e perguntas extras).

## Estrutura

```
frontend/
├── index.html            ← HTML de entrada do Vite (lang pt-BR, theme-color, ícones)
├── vite.config.ts        ← PWA (manifest), proxy /api, porta 5173
├── Procfile              ← web: npm start (Heroku)
├── public/icons/         ← icon.svg, icon-192.png, icon-512.png (servidos como estão)
├── assets/source/        ← logo original (fonte dos ícones, não é servida)
└── src/
    ├── main.tsx          ← monta o React
    ├── App.tsx           ← rotas (BrowserRouter)
    ├── pages/            ← uma tela por arquivo (Página.tsx + Página.css); lista em "Telas"
    ├── styles/tokens.css ← todas as cores do app, por tema; nenhum outro arquivo escreve cor direto (`npm run lint` confere)
    ├── index.css         ← estilos globais e botões
    ├── vite-env.d.ts     ← tipos de import.meta.env (VITE_API_URL, VITE_GOOGLE_CLIENT_ID)
    ├── theme/            ← nome e mensagem dos temas, tema em vigor e o aviso de troca (cores em styles/tokens.css)
    ├── auth/             ← login com Google (redirecionamento), AuthProvider, guarda de rotas
    ├── components/       ← componentes reutilizáveis (Avatar, DatePicker, Switch, ConfirmDialog, Toast,
    │                       CandidateList, EventForm, HomeSchedule, Logo, MySwaps, OpenSwaps, NoCoordinator, PendingSection, SwapCard, WhatsAppLink, TeamDays, TeamStats, PageHeader, BottomSheet, MonthPicker, TimePicker, RadioOptions, WizardSteps, RuleEditor,
    │                       MentionTextarea, RuleText)
    └── api/client.ts     ← chamadas à API (espelha ../backend/openapi.yaml) e token de sessão
```

## Comandos

- `npm install`: na primeira vez
- `npm run dev`: servidor de dev em http://localhost:5173 (backend precisa estar em :5025)
- `npm run build`: build de produção em `dist/`
- `npm start`: serve o `dist/` como no Heroku (`serve -s`, porta `$PORT` ou 3000)
- `npm run preview`: serve o `dist/` localmente, para testar PWA/instalação
  (abre em `http://localhost:4173/`)
- `npm run lint`: oxlint e a checagem de cores (`scripts/check-colors.mjs`: cor fora de `tokens.css` e contraste dos temas)
- `npm run android`: liga a porta 5173 do celular (USB) ao Vite do computador
- `npm run release`: nova versão com **release-it** (`.release-it.js`): roda lint e
  build, sobe a versão no `package.json`, atualiza o `CHANGELOG.md`, commita
  `chore(release): vX.Y.Z`, cria a tag e envia para o GitHub
- `npm run deploy`: `git push heroku main`

### Versionamento (SemVer, commits desde a última tag)

- breaking change (`feat!:`, `fix!:`, `BREAKING CHANGE`) → `1.2.3` → `2.0.0`
- algum `feat` → `1.2.3` → `1.3.0`
- só outros tipos (`fix`, `docs`, `chore`, `refactor`...) → `1.2.3` → `1.2.4`

Exige branch `main`, arquivos rastreados sem mudanças e upstream configurado.

### Rodar/debugar pelo Cursor

Abra o workspace `../escala-estacionamento.code-workspace`. Em Run and Debug:
- **Frontend: Vite + Chrome**: sobe o Vite e abre o Chrome com o debugger
  conectado (breakpoints nos `.tsx` funcionam no editor)
- **Frontend: só Vite**: só o servidor de dev
- **Frontend: preview do build (PWA)**: build + preview, para testar a instalação
- **Full stack: backend + frontend** (definido no workspace): MySQL + API Go + Vite + Chrome

## Foco: app de celular

O app é feito para **celular** (PWA instalado na tela inicial). Layout, tamanhos e
interações são pensados para ele; o desktop não é alvo de design.

- Desenhe e teste primeiro numa tela de celular (DevTools, modo dispositivo, ~360–430px).
- Padrões de app nativo: barra no topo, menu ☰, listas em uma coluna, bottom sheet
  para escolhas, botões grandes. Nada de layouts em grade ou várias colunas.
- **Escolha de datas:**
  - **Datas próximas de hoje** (votação, dia de evento): use o calendário nativo
    (`<input type="date">`). Ele abre na data atual e mostra o dia da semana, com `min`/`max`
    para limitar a faixa.
  - **Datas distantes** (ex.: nascimento): use o `DatePicker` (painel em passos ano → mês → dia).
    No calendário nativo, chegar a uma data longe exige muitos toques.
- No desktop basta não quebrar: o conteúdo fica numa coluna estreita e centralizada
  (`max-width`), sem ocupar a tela de ponta a ponta.

## Requisitos do PWA (não quebrar)

- O app precisa continuar **instalável** (Android/Chrome e iOS/Safari):
  manifest válido, service worker registrado, ícones 192 e 512, `display: standalone`.
- Identidade visual: `theme_color` `#0b3d91` (azul) e `background_color` `#fdf3e3` (creme), as cores do logo "alicerce". Valem para o ícone e a abertura do app instalado; dentro do app, as cores são as do tema em vigor (spec `app-theme`).
- `lang="pt-BR"` no HTML.
- Pensar **mobile-first**: a maior parte do uso será pelo celular. Alvos de toque
  com pelo menos ~44px e respeito à safe-area (notch).
- Em dev (`npm run dev`) o service worker **não** é registrado; para testar a
  instalação use `npm run build && npm run preview`.

## Integração com o backend

- Chamadas HTTP/JSON para rotas `/api/...` do backend.
- Contrato: `../backend/openapi.yaml`. Consulte antes de criar ou alterar chamadas.
- A URL base da API vem de `VITE_API_URL`, nunca fixada no código:
  - **dev:** deixe vazio, e o proxy do Vite manda `/api/*` para `http://localhost:5025`;
  - **produção:** URL do backend no Heroku, como Config Var do app frontend
    (lida **no build**: mudou o valor, precisa de novo deploy).
- Toda chamada nova entra em `src/api/client.ts`, com tipos iguais aos do `openapi.yaml`.
- A porta 5173 é fixa (`strictPort`), porque é a origem liberada no CORS do backend em dev.
- Sessão: o token vai no header `Authorization: Bearer` (guardado no `localStorage`),
  não em cookie. Um `401` apaga o token e volta para a home deslogada.

## Login com Google

- `VITE_GOOGLE_CLIENT_ID`: Client ID OAuth (tipo Web) do Google Cloud Console, lido **no build**.
  - **dev:** em `.env.local` (ignorado pelo git; modelo em `.env.example`);
  - **produção:** Config Var do app frontend no Heroku (mudou, precisa de novo deploy).
- Sem ele, o botão aparece desabilitado. O backend usa o mesmo valor em `GOOGLE_CLIENT_ID`.
- O login é por **redirecionamento** (OpenID Connect, não popup): a aba vai ao Google e
  volta em `/login/callback` (`LoginCallbackPage`). Detalhes na spec `user-auth`.
- No Console do Google (Client ID Web → "URIs de redirecionamento autorizados"), cada
  endereço de onde se abre o app precisa de `<origem>/login/callback`:
  `http://localhost:5173`, `http://localhost:4173` (preview), a URL do front no Heroku e
  o túnel de teste. Sem isso o Google responde `redirect_uri_mismatch`.

### Testar no celular antes do deploy

O Google não aceita IP da rede local (`192.168.x.x`) na volta do login. Use:
- **Túnel HTTPS** (iPhone e Android): `ngrok http 5173` (ou `5173` → `4173` para testar
  a instalação do PWA com `npm run build && npm run preview`). Cadastre
  `https://<túnel>/login/callback` no Console. Os hosts de túnel já estão liberados no
  `vite.config.ts`, e o `/api` vai pelo proxy para o backend local.
- **Android por USB:** `npm run android` (espera o celular aparecer no adb e faz o
  `adb reverse tcp:5173 tcp:5173`) e abra `http://localhost:5173` no celular. A regra some
  quando o cabo desconecta: rode de novo a cada reconexão.

## Deploy: Heroku

- App **`estacionamento`** no Heroku (plano Eco, dorme quando ocioso), remote git `heroku`.
  URL: https://estacionamento-4c4f6fac9484.herokuapp.com. É o link que as pessoas
  abrem no celular para instalar o app.
- O buildpack Node roda `npm install` → `npm run build` → `npm start`
  (`serve -s dist`). A versão do Node vem de `engines` no `package.json`.
- O `serve` fica em `dependencies` (e não em `devDependencies`), porque roda em
  produção. Vite e plugins ficam em `devDependencies`: são usados só no build.
- O Heroku serve via HTTPS (requisito para PWA e service worker).

```bash
# já configurado:
#   VITE_API_URL=https://estacionamento-backend-96cbb4e79245.herokuapp.com
git push heroku main
```

No backend, `CORS_ALLOWED_ORIGINS` já libera https://estacionamento-4c4f6fac9484.herokuapp.com.
Se a URL do front mudar, atualize as duas pontas.
