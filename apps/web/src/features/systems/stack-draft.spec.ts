import { describe, expect, it } from 'vitest'
import { emptyServer, type ServerDraft, stackBody, stackErrors } from './stack-draft'

const server = (patch: Partial<ServerDraft> = {}): ServerDraft => ({
  ...emptyServer(),
  key: 's',
  name: ' AP ',
  count: '2',
  cpuCores: '8',
  memoryGb: '',
  components: [{ key: 'c', technology: { id: 't1', name: 'JEUS' }, version: ' 8.5.4 ', note: ' ' }],
  ...patch,
})

describe('서버 구성 입력', () => {
  it('공백을 다듬고, 빈 스펙은 null, 기술 안 고른 줄은 뺀다', () => {
    const body = stackBody(
      [
        server({
          components: [...server().components, { key: 'x', technology: null, version: '', note: '' }],
        }),
      ],
      3,
    )
    expect(body).toEqual({
      version: 3,
      servers: [
        {
          role: 'was',
          environment: 'prod',
          name: 'AP',
          count: 2,
          cpuCores: 8,
          memoryGb: null,
          components: [{ technologyId: 't1', version: '8.5.4', note: null }],
        },
      ],
    })
  })

  it('이름·기술·버전·중복을 칸마다 알린다', () => {
    const errors = stackErrors([
      server({
        name: ' ',
        components: [
          { key: 'a', technology: { id: 't1', name: 'JEUS' }, version: 'latest', note: '' },
          { key: 'b', technology: { id: 't1', name: 'JEUS' }, version: '8.5', note: '' },
          { key: 'c', technology: null, version: '1', note: '' },
        ],
      }),
    ])
    expect(Object.fromEntries(errors)).toEqual({
      's/name': 'errorName',
      's/a/version': 'errorVersion',
      's/b/technology': 'errorDuplicate',
      's/c/technology': 'errorTechnology',
    })
  })
})
