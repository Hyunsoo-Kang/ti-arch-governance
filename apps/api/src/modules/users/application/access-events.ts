/**
 * 계정 접근이 줄어드는 변경(비활성화·역할 회수)이 내는 이벤트. 두 이벤트는 실행 시점이 다르다.
 *
 * - `user.deactivated`: 비활성화 트랜잭션 **안에서** 발행한다. 구독자는 비활성화와 원자적이어야 하는 일만 한다
 *   (세션 폐기). 구독자가 실패하면 비활성화도 롤백된다.
 * - `user.access_reduced`: 비활성화·역할 회수가 **커밋된 뒤** 발행한다(`Database.afterCommit`). 구독자의 실패는 계정
 *   변경을 되돌리지 않으므로 구독자가 실패를 스스로 기록하고 복구 경로를 남겨야 한다(검토 요청 정리 → 관리자 할 일).
 */
export type AccessReduction = 'deactivated' | 'role_revoked'

declare module '../../../shared/events/in-process-dispatcher.js' {
  interface DomainEventMap {
    'user.deactivated': { userId: string }
    'user.access_reduced': { userId: string; cause: AccessReduction }
  }
}
