export type WithdrawReturnStage = 'judging' | 'draft'

export function withdrawReturnStage({ hasSelfChecker }: { hasSelfChecker: boolean }): WithdrawReturnStage {
  return hasSelfChecker ? 'judging' : 'draft'
}
