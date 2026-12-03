export const JUDGE_FEATURES = ['claims', 'scope', 'adrCheck', 'compliance'] as const
export type JudgeFeature = (typeof JUDGE_FEATURES)[number]

export const JUDGE_FEATURE_FLAGS = {
  claims: 'judgeClaims',
  scope: 'judgeScope',
  adrCheck: 'judgeAdrCheck',
  compliance: 'judgeCompliance',
} as const satisfies Record<JudgeFeature, `judge${string}`>
export type JudgeFeatureFlag = (typeof JUDGE_FEATURE_FLAGS)[JudgeFeature]
export const JUDGE_FLAG_NAMES: readonly JudgeFeatureFlag[] = JUDGE_FEATURES.map((f) => JUDGE_FEATURE_FLAGS[f])
