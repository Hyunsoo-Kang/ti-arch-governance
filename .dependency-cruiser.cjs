const testSource = '(?:\\.(?:spec|test)\\.[cm]?[jt]sx?$|/(?:__tests__|__mocks__|test-support)/)'

module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'no-production-imports-test-code',
      severity: 'error',
      from: { pathNot: testSource },
      to: { path: testSource },
    },
    {
      name: 'no-api-infrastructure-to-presentation',
      severity: 'error',
      from: { path: '^apps/api/src/modules/[^/]+/infrastructure/', pathNot: testSource },
      to: { path: '^apps/api/src/modules/[^/]+/presentation/' },
    },
    {
      name: 'no-api-domain-to-prisma',
      severity: 'error',
      from: { path: '^apps/api/src/modules/[^/]+/domain/', pathNot: testSource },
      to: { path: '^apps/api/src/shared/prisma/', reachable: true },
    },
    {
      name: 'no-api-controller-to-infrastructure',
      severity: 'error',
      from: { path: '^apps/api/src/modules/[^/]+/presentation/.*\\.controller\\.ts$' },
      to: { path: '^apps/api/src/(?:modules/[^/]+/infrastructure/|shared/prisma/)' },
    },
  ],
  options: {
    includeOnly: '^apps/(api|web)/src/',
    exclude: '^apps/api/src/generated/',
    tsPreCompilationDeps: false,
  },
}
