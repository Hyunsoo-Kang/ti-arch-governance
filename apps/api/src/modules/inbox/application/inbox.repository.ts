export interface NewWorkItem {
  assigneeId: string
  kind: string
  sourceArtifactId: string | null
  reason: string
  dueAt: Date | null
}

export interface NewNotification {
  recipientId: string
  kind: string
  title: string
  link: string
  workItemId: string | null
}

export const INBOX_REPOSITORY = Symbol('INBOX_REPOSITORY')

export interface InboxRepository {
  addWorkItem(item: NewWorkItem): Promise<{ id: string }>
  completeWorkItems(
    filter: { kind: string; sourceArtifactId?: string | null; assigneeId?: string; link?: string },
    at: Date,
  ): Promise<number>
  addNotification(notification: NewNotification): Promise<{ id: string }>
  /** 받는 사람의 안 읽은 알림을 읽음으로. ids가 null이면 전부 */
  markNotificationsRead(recipientId: string, ids: readonly string[] | null, at: Date): Promise<void>
}
