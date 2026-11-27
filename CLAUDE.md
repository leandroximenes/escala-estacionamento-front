# Frontend: Escala Estacionamento

Leia também o `../CLAUDE.md` (visão geral e convenções comuns).

## Stack

- **React 19 + Vite + TypeScript**, como **PWA instalável no celular**.
- PWA via **`vite-plugin-pwa`**: o manifest e o service worker (Workbox) são
  gerados no build, a partir de `vite.config.ts`. Não existe `manifest.json`
  nem `sw.js` escritos à mão.
- Lint: **oxlint** (`.oxlintrc.json`).
- Estado atual: uma tela que consulta `GET /api/health` e mostra o status da API e do banco.

## Estrutura

```
frontend/
├── index.html            ← HTML de entrada do Vite (lang pt-BR, theme-color, ícones)
├── vite.config.ts        ← base do Pages, PWA (manifest), proxy /api, porta 5173
├── public/icons/         ← icon.svg, icon-192.png, icon-512.png (servidos como estão)
├── assets/source/        ← logo original (fonte dos ícones, não é servida)
└── src/
    ├── main.tsx          ← monta o React
    ├── App.tsx / App.css ← tela atual (status do sistema)
    ├── index.css         ← tokens de cor e estilos globais
    ├── vite-env.d.ts     ← tipos de import.meta.env (VITE_API_URL)
    └── api/client.ts     ← chamadas à API (espelha ../backend/openapi.yaml)
```

## Comandos

- `npm install`: na primeira vez
- `npm run dev`: servidor de dev em http://localhost:5173 (backend precisa estar em :5025)
- `npm run build`: build de produção em `dist/` (já com o `base` do Pages)
- `npm run preview`: serve o `dist/` localmente, para testar PWA/instalação
  (abre em `http://localhost:4173/escala-estacionamento-front/`)
- `npm run lint`: oxlint

### Rodar/debugar pelo Cursor

Abra o workspace `../escala-estacionamento.code-workspace`. Em Run and Debug:
- **Frontend: Vite + Chrome**: sobe o Vite e abre o Chrome com o debugger
  conectado (breakpoints nos `.tsx` funcionam no editor)
- **Frontend: só Vite**: só o servidor de dev
- **Frontend: preview do build (PWA)**: build + preview, para testar a instalação
- **Full stack: backend + frontend** (definido no workspace): MySQL + API Go + Vite + Chrome

## Requisitos do PWA (não quebrar)

- O app precisa continuar **instalável** (Android/Chrome e iOS/Safari):
  manifest válido, service worker registrado, ícones 192 e 512, `display: standalone`.
- Identidade visual: `theme_color` `#1e3a8a` (azul) e `background_color` `#f8fafc`.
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
  - **produção:** URL do Heroku, definida no build (ex.: variável no GitHub Actions).
- Toda chamada nova entra em `src/api/client.ts`, com tipos iguais aos do `openapi.yaml`.
- A porta 5173 é fixa (`strictPort`), porque é a origem liberada no CORS do backend em dev.

## Deploy: GitHub Pages

- Deploy por **GitHub Actions** para o GitHub Pages. O link do Pages é o que as
  pessoas abrem no celular para instalar o app.
- O app é servido em subcaminho (`https://leandroximenes.github.io/escala-estacionamento-front/`):
  - o `base` do Vite é `/escala-estacionamento-front/` no build (`vite.config.ts`);
  - `start_url` e `scope` do manifest seguem o `base` automaticamente.
- O workflow do GitHub Actions ainda **não foi criado**.
- O Pages serve via HTTPS (requisito para PWA e service worker).
- Se o nome do repo mudar, a URL muda: revisar `base`, manifest e a origem
  liberada no CORS do backend.
