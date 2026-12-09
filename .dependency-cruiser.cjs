module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    includeOnly: '^apps/(api|web)/src/',
    exclude: '^apps/api/src/generated/',
    tsPreCompilationDeps: false,
  },
}
