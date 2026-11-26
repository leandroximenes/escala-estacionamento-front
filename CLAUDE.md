# Frontend: Escala Estacionamento

Leia também o `../CLAUDE.md` (visão geral e convenções comuns).

## Stack

- **Alvo:** React + Vite + TypeScript, como **PWA instalável no celular**.
- **Estado atual:** ainda é um PWA em HTML puro (Hello World). A migração para
  React + Vite é a próxima etapa e ainda **não foi feita**: não assuma que existem
  `package.json`, `src/` etc. até que existam.

## Estrutura atual

```
frontend/
├── index.html          ← página única (Hello World) + registro do service worker
├── manifest.json       ← manifest do PWA (nome, cores, ícones)
├── sw.js               ← service worker mínimo (só habilita a instalação)
└── assets/
    ├── icons/          ← icon.svg, icon-192.png, icon-512.png (usados pelo PWA)
    └── source/         ← logo original (fonte dos ícones, não é servida no app)
```

## Requisitos do PWA (não quebrar)

- O app precisa continuar **instalável** (Android/Chrome e iOS/Safari):
  manifest válido, service worker registrado, ícones 192 e 512, `display: standalone`.
- Identidade visual: `theme_color` `#1e3a8a` (azul) e `background_color` `#f8fafc`.
- `lang="pt-BR"` no HTML.
- Pensar **mobile-first**: a maior parte do uso será pelo celular.

## Plano da migração para React + Vite (quando for pedida)

- Criar o projeto com o template `react-ts` do Vite.
- Usar `vite-plugin-pwa` para gerar manifest e service worker, levando os valores
  do `manifest.json` atual. Os ícones vão para `public/icons/`.
- Proxy de dev: `/api` → `http://localhost:8080` (backend Go).
- Depois da migração, atualizar este arquivo com comandos (`npm run dev`,
  `npm run build`, lint) e a nova estrutura de pastas.

## Integração com o backend

- Chamadas HTTP/JSON para rotas `/api/...` do backend.
- Contrato: `../backend/openapi.yaml`. Consulte antes de criar ou alterar chamadas.
- A URL base da API deve vir de variável de ambiente do Vite (`VITE_API_URL`),
  nunca fixada no código. Em produção ela aponta para o Heroku.

## Deploy: GitHub Pages

- Deploy por **GitHub Actions** para o GitHub Pages. O link do Pages é o que as
  pessoas abrem no celular para instalar o app.
- O app é servido em subcaminho (`https://leandroximenes.github.io/escala-estacionamento-front/`):
  - use caminhos **relativos** (ou o `base` do Vite igual ao nome do repo);
  - `start_url` e `scope` do manifest e o registro do service worker devem
    respeitar esse subcaminho, senão a instalação/offline quebra.
- O Pages serve via HTTPS (requisito para PWA e service worker).
- Se o nome do repo mudar, a URL muda: revisar `base`, manifest e a origem
  liberada no CORS do backend.
