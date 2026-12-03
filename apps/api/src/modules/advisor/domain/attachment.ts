export const MEDIA_TYPES = ['pdf', 'docx', 'pptx', 'png', 'jpeg'] as const
export type MediaType = (typeof MEDIA_TYPES)[number]

export const SEND_MODES = ['original', 'masked_text'] as const
export type SendMode = (typeof SEND_MODES)[number]

export const ATTACHMENT_LIMITS = {
  maxBytes: 20 * 1024 * 1024,
  maxPages: 100,
  perRequest: 5,
  staleHours: 24,
} as const
