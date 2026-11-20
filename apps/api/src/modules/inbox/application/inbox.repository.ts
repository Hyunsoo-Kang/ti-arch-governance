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
}
