/** 011 보정 판정 실호출 확인(개발용). pnpm exec node --env-file=.env.local --import @swc-node/register/esm-register scripts/judge-smoke.ts */
import { TypeSafeJudge } from '../src/modules/advisor/infrastructure/typesafe-judge.js'

const judge = new TypeSafeJudge(process.env['TYPESAFE_API_KEY'])
const r = await judge.judge({
  purpose: 'claim_support',
  state: {
    claim: 'Redis 캐시는 기준선에서 허용 수준이므로 그대로 써도 된다.',
    evidence: 'BSL-TA-0001#3 Redis 7.x — 채택 수준: 지양. 신규 도입 시 ADR로 승인받는다.',
  },
  questions: {
    supported: { type: 'noul', instructions: '근거(evidence)가 주장(claim)을 그대로 뒷받침하는가?' },
    division: {
      type: 'choice',
      instructions: '요구사항이 속한 사업 부문은?',
      criteria: {
        FIN: '금융',
        AIR: '항공',
        LOG: '물류',
        MOB: '모빌리티',
        COMMON: '전사 공통·특정 부문 아님',
      },
    },
  },
})
console.log(JSON.stringify(r, null, 1))
