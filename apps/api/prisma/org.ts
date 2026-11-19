export const ORG_UNITS = [
  {
    code: 'DAA',
    name: '항공담당',
    teams: [
      { code: 'OAS', name: '항공관리시스템팀' },
      { code: 'OAP', name: '항공영업시스템팀' },
      { code: 'IOT', name: 'DC클라우드팀' },
      { code: 'DIN', name: '정보보안팀' },
      { code: 'SAB', name: '항공사업팀' },
    ],
  },
  {
    code: 'DMT',
    name: '공항/물류담당',
    teams: [
      { code: 'SCN', name: '공항/물류사업팀' },
      { code: 'SMT', name: '모빌리티사업팀' },
      { code: 'DBD', name: '플랫폼사업팀' },
    ],
  },
  {
    code: 'DFM',
    name: '금융담당',
    teams: [
      { code: 'SFS', name: '금융DX1팀' },
      { code: 'SFB', name: '금융DX2팀' },
      { code: 'SIC', name: 'AX사업팀' },
    ],
  },
  {
    code: 'DIT',
    name: 'DX컨설팅담당',
    teams: [
      { code: 'DCS', name: '공항/물류컨설팅팀' },
      { code: 'DCL', name: '모빌리티컨설팅팀' },
      { code: 'DFC', name: '금융컨설팅팀' },
      { code: 'DTI', name: 'TI팀' },
    ],
  },
] as const

export type TeamCode = (typeof ORG_UNITS)[number]['teams'][number]['code']
