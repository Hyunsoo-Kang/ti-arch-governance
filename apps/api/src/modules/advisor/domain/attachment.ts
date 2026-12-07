import { ATTACHMENT_MAX_BYTES, ATTACHMENT_PER_REQUEST } from '@tig/rules'

export const MEDIA_TYPES = ['pdf', 'docx', 'pptx', 'png', 'jpeg'] as const
export type MediaType = (typeof MEDIA_TYPES)[number]

export const SEND_MODES = ['original', 'masked_text'] as const
export type SendMode = (typeof SEND_MODES)[number]

/** 파일 크기·요청당 개수는 웹 첨부 선택과 함께 @tig/rules 한 곳 */
export const ATTACHMENT_LIMITS = {
  maxBytes: ATTACHMENT_MAX_BYTES,
  maxPages: 100,
  perRequest: ATTACHMENT_PER_REQUEST,
  staleHours: 24,
} as const
