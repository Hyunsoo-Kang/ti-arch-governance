import type { TestUser } from './session.js'
import type { TestApp } from './app.js'
import { TEST_ORIGIN } from './app.js'
import { principleV2Rest } from './principle-fields.js'

/** 채팅·권고 통합 테스트용 승인 산출물 만들기(007 advisor.int.spec과 같은 절차) */
export function governanceData(
  t: TestApp,
  users: { admin: TestUser; ta: TestUser; ta2: TestUser; delivery: TestUser },
  leaf: string,
) {
  const call = (method: 'get' | 'post' | 'put' | 'patch', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
  const { admin, ta, ta2, delivery } = users
  const scope = { kind: 'divisions', codes: ['FIN'] }

  async function technology(name: string) {
    return (
      (await call('post', '/technologies', admin).send({ name, defaultCategoryId: leaf }).expect(201))
        .body as { id: string }
    ).id
  }

  async function principle() {
    const { code } = (
      await call('post', '/principles', ta)
        .send({
          area: 'TA',
          name: '표준 OS 원칙',
          scope,
          statement: '표준 OS를 쓴다',
          ...principleV2Rest,
        })
        .expect(201)
    ).body as { code: string }
    await call('post', `/principles/${code}/versions/1/review-request`, ta)
      .send({ reviewerIds: [ta2.id] })
      .expect(201)
    await call('post', `/principles/${code}/versions/1/decisions`, ta2)
      .send({ decision: 'approve' })
      .expect(200)
    return `${code}@v1`
  }

  async function baseline(ground: string, items: [string, string][]) {
    const { code } = (
      await call('post', '/baselines', ta).send({ area: 'TA', name: '금융 OS 기준선', scope }).expect(201)
    ).body as { code: string }
    const v = (await call('get', `/baselines/${code}/versions/1`, ta).expect(200)).body as { etag: string }
    await call('patch', `/baselines/${code}/versions/1`, ta)
      .set('If-Match', v.etag)
      .send({
        name: '금융 OS 기준선',
        scope,
        overview: '',
        grounds: [ground],
        base: null,
        items: items.map(([technologyId, level]) => ({
          technologyId,
          categoryId: leaf,
          level,
          replacementNo: null,
        })),
      })
      .expect(200)
    await call('post', `/baselines/${code}/versions/1/review-request`, ta)
      .send({ reviewerIds: [ta2.id] })
      .expect(201)
    await call('post', `/baselines/${code}/versions/1/decisions`, ta2)
      .send({ decision: 'approve', acknowledgeUnresolved: true })
      .expect(200)
    return code
  }

  /** ADR 초안(v1)을 만들고, approve면 승인까지 */
  async function adr(system: string, title: string, approve = true) {
    const { code } = (await call('post', '/adrs', ta).send({ area: 'TA', title, scope }).expect(201))
      .body as { code: string }
    const v = (await call('get', `/adrs/${code}/versions/1`, ta).expect(200)).body as { etag: string }
    await call('patch', `/adrs/${code}/versions/1`, ta)
      .set('If-Match', v.etag)
      .send({
        title,
        scope,
        context: `${title}: 정산 배치 서버 OS를 정한다.`,
        drivers: ['안정성'],
        options: [
          { name: 'Rocky Linux', pros: ['표준'], cons: [] },
          { name: 'CentOS', pros: ['익숙함'], cons: ['지원 종료'] },
        ],
        decision: { optionKey: 'index:0', rationale: '표준을 따른다.' },
        consequences: { positive: [], negative: [], risks: [] },
        technologyIds: [],
        systemIds: [system],
        grounds: [],
        supersedes: [],
      })
      .expect(200)
    if (!approve) return code
    await call('post', `/adrs/${code}/versions/1/review-request`, ta)
      .send({ reviewerIds: [ta2.id] })
      .expect(201)
    await call('post', `/adrs/${code}/versions/1/decisions`, ta2)
      .send({ decision: 'approve', acknowledgeUnresolved: true })
      .expect(200)
    return code
  }

  async function review(system: string, ground: string, note: string) {
    const gate = (await call('post', '/review-gates', admin).send({ name: '착수' }).expect(201)).body as {
      id: string
    }
    await call('post', `/review-gates/${gate.id}/checklist`, admin)
      .send({
        items: [
          {
            question: '원칙 준수',
            required: true,
            evidenceRequired: false,
            grounds: [{ code: ground.split('@')[0], versionNo: 1 }],
          },
        ],
      })
      .expect(201)
    await call('post', `/review-gates/${gate.id}/approval-line`, admin)
      .send({ stages: [{ name: 'TA 검토', area: 'TA' }] })
      .expect(201)
    const { code } = (
      await call('post', '/reviews', delivery)
        .send({ systemId: system, gateId: gate.id, newCycle: { name: '2027 1차' } })
        .expect(201)
    ).body as { code: string }
    const v = (await call('get', `/reviews/${code}/versions/1`, delivery).expect(200)).body as {
      etag: string
      title: string
    }
    await call('put', `/reviews/${code}/versions/1`, delivery)
      .set('If-Match', v.etag)
      .send({
        title: v.title,
        summary: '요약',
        technologyIds: [],
        links: [],
        answers: [{ itemNo: 1, answer: 'met', note, evidence: [] }],
        grounds: [],
      })
      .expect(200)
    await call('post', `/reviews/${code}/versions/1/review-request`, delivery)
      .send({ stages: [{ order: 1, userId: ta.id }] })
      .expect(204)
    await call('post', `/reviews/${code}/versions/1/decisions`, ta)
      .send({ decision: 'approve', result: 'pass', acknowledgeUnresolved: true })
      .expect(204)
    return code
  }

  return { technology, principle, baseline, adr, review }
}
