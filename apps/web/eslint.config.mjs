import boundaries from 'eslint-plugin-boundaries'
import i18next from 'eslint-plugin-i18next'
import { base } from '@tig/config/eslint'

export default [
  ...base,
  { ignores: ['.next/**', 'next-env.d.ts', 'playwright-report/**', 'test-results/**'] },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { boundaries },
    settings: {
      'import/resolver': { typescript: { project: './tsconfig.json' } },
      'boundaries/include': ['src/**/*.{ts,tsx}'],
      'boundaries/elements': [
        { type: 'app', pattern: 'src/app' },
        { type: 'feature', pattern: 'src/features/*', capture: ['feature'] },
        { type: 'shared', pattern: 'src/shared' },
      ],
    },
    rules: {
      'boundaries/dependencies': [
        2,
        {
          default: 'allow',
          policies: [
            {
              from: { element: { type: 'feature' } },
              disallow: { to: { element: { type: 'app' } } },
              message: 'features는 app에 의존하지 않는다(app → features → shared)',
            },
            {
              from: { element: { type: 'feature' } },
              disallow: {
                to: {
                  element: { type: 'feature', captured: { feature: '!{{ from.element.captured.feature }}' } },
                },
              },
              message: 'feature끼리 직접 import하지 않는다',
            },
            {
              from: { element: { type: 'shared' } },
              disallow: { to: { element: { types: ['app', 'feature'] } } },
              message: 'shared는 app·features에 의존하지 않는다',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/**/*.tsx'],
    ignores: ['src/**/*.spec.tsx', 'src/**/*.test.tsx'],
    plugins: { i18next },
    rules: {
      'i18next/no-literal-string': [
        2,
        {
          mode: 'jsx-only',
          'jsx-attributes': { include: ['alt', 'title', 'placeholder', 'label', 'eyebrow', 'aria-label'] },
          callees: { exclude: ['cn', 'clsx'] },
        },
      ],
    },
  },
]
