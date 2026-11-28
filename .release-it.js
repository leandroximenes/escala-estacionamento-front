// Configuração do release-it (npm run release).
// Regra de versão (Conventional Commits), olhando os commits desde a última tag:
//   - algum breaking change (feat!:, fix!:, BREAKING CHANGE) → MAIOR    1.2.3 → 2.0.0
//   - algum feat                                               → MENOR    1.2.3 → 1.3.0
//   - qualquer outro (fix, docs, chore, refactor...)           → CORREÇÃO 1.2.3 → 1.2.4

/** @param {Array<{type?: string, notes: unknown[]}>} commits */
function whatBump(commits) {
  if (commits.length === 0) return { level: null, reason: 'nenhum commit novo' }
  if (commits.some((c) => c.notes.length > 0)) return { level: 0, reason: 'breaking change' }
  if (commits.some((c) => c.type === 'feat')) return { level: 1, reason: 'feat' }
  return { level: 2, reason: 'sem feat (fix, docs, chore...)' }
}

export default {
  git: {
    requireBranch: 'main',
    requireCleanWorkingDir: true,
    requireUpstream: true,
    commitMessage: 'chore(release): v${version}',
    tagName: 'v${version}',
    tagAnnotation: 'Release v${version}',
    push: true,
  },
  npm: { publish: false }, // só sobe a versão no package.json
  github: { release: false },
  hooks: {
    'before:init': ['npm run lint', 'npm run build'],
    'after:release': "echo 'Versão v${version} publicada no GitHub. Para o deploy: npm run deploy'",
  },
  plugins: {
    '@release-it/conventional-changelog': {
      preset: { name: 'conventionalcommits' },
      whatBump,
      infile: 'CHANGELOG.md',
      header: '# Changelog',
    },
  },
}
