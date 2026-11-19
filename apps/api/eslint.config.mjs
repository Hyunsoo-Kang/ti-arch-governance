import boundaries from 'eslint-plugin-boundaries'
import { base } from '@tig/config/eslint'

const layer = (name) => ({ element: { type: 'layer', captured: { layer: name } } })

export default [
  ...base,
  { ignores: ['dist/**', 'src/generated/**', 'coverage/**'] },
  {
    files: ['src/**/*.ts'],
    plugins: { boundaries },
    settings: {
      'import/resolver': { typescript: { project: './tsconfig.json' } },
      'boundaries/include': ['src/**/*.ts'],
      'boundaries/elements': [
        { type: 'layer', pattern: 'src/modules/*/*', capture: ['module', 'layer'] },
        { type: 'shared', pattern: 'src/shared/*', capture: ['area'] },
        { type: 'generated', pattern: 'src/generated/*' },
      ],
    },
    rules: {
      'boundaries/dependencies': [
        2,
        {
          default: 'allow',
          policies: [
            {
              from: { element: { type: 'layer' } },
              disallow: {
                to: {
                  element: {
                    type: 'layer',
                    captured: {
                      module: '!{{ from.element.captured.module }}',
                      layer: '{domain,application,infrastructure,presentation}',
                    },
                  },
                },
              },
              message: '다른 모듈은 index.ts(공개 서비스)로만 접근한다',
            },
            {
              from: layer('domain'),
              disallow: { to: { element: { type: 'generated' } } },
              message: 'domain은 프레임워크·인프라에 의존하지 않는다',
            },
            {
              from: layer('domain'),
              disallow: { to: { element: { type: 'layer', captured: { layer: '!domain' } } } },
              message: 'domain은 다른 계층에 의존하지 않는다',
            },
            {
              from: layer('application'),
              disallow: { to: { element: { type: 'layer', captured: { layer: 'presentation' } } } },
              message: 'application은 presentation에 의존하지 않는다',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/modules/*/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@nestjs/*', '@prisma/*', 'pg', 'express'],
              message: 'domain은 NestJS·Prisma 등 프레임워크를 import하지 않는다',
            },
            {
              group: ['../../*/index.js', '../../../*/index.js'],
              message: 'domain은 다른 모듈에 의존하지 않는다',
            },
          ],
        },
      ],
    },
  },
]
