import { ATTACHMENT_MAX_BYTES } from '@tig/rules'
import { unzipSync } from 'fflate'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'

/** 052 프로젝트 문서 종류·형식(spec 052) */
export const DOCUMENT_KINDS = ['rfp', 'proposal', 'contract', 'minutes', 'deliverable', 'other'] as const
export type DocumentKind = (typeof DOCUMENT_KINDS)[number]

export const DOCUMENT_MEDIA_TYPES = ['pdf', 'docx', 'pptx', 'xlsx', 'hwp', 'hwpx'] as const
export type DocumentMediaType = (typeof DOCUMENT_MEDIA_TYPES)[number]

export const DOCUMENT_LIMITS = {
  /** AI 첨부와 같은 저장소·버킷이라 같은 한도 */
  maxBytes: ATTACHMENT_MAX_BYTES,
  title: 120,
  note: 500,
  fileName: 200,
  staleHours: 24,
} as const

export const DOCUMENT_MIME: Record<DocumentMediaType, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  hwp: 'application/x-hwp',
  hwpx: 'application/hwp+zip',
}

const starts = (bytes: Uint8Array, sig: readonly number[]) => sig.every((b, i) => bytes[i] === b)

/** 바이트 배열 안에 ASCII 문자열이 있는가(한글 hwp는 OLE 안 FileHeader 스트림에 서명 문자열이 있다) */
function contains(bytes: Uint8Array, text: string): boolean {
  const needle = Array.from(text, (c) => c.charCodeAt(0))
  const first = needle[0]
  outer: for (let i = bytes.indexOf(first ?? 0); i !== -1; i = bytes.indexOf(first ?? 0, i + 1)) {
    for (let j = 1; j < needle.length; j++) if (bytes[i + j] !== needle[j]) continue outer
    return true
  }
  return false
}

/**
 * 매직 바이트로 실제 형식. OLE 컨테이너는 한글(hwp) 서명이 있으면 hwp, 아니면 암호 걸린 Office·옛 형식이라 encrypted.
 * 알 수 없으면 null.
 */
export function detectDocument(bytes: Uint8Array): DocumentMediaType | 'encrypted' | null {
  if (starts(bytes, [0x25, 0x50, 0x44, 0x46])) return 'pdf'
  if (starts(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))
    return contains(bytes, 'HWP Document File') ? 'hwp' : 'encrypted'
  if (!starts(bytes, [0x50, 0x4b, 0x03, 0x04])) return null
  try {
    const entries = unzipSync(bytes, {
      filter: (f) =>
        f.name === 'mimetype' ||
        f.name === 'word/document.xml' ||
        f.name === 'xl/workbook.xml' ||
        f.name.startsWith('ppt/presentation') ||
        f.name === 'Contents/content.hpf',
    })
    const names = Object.keys(entries)
    if (names.some((n) => n.startsWith('ppt/'))) return 'pptx'
    if (names.includes('word/document.xml')) return 'docx'
    if (names.includes('xl/workbook.xml')) return 'xlsx'
    const mimetype = entries['mimetype']
    if (
      names.includes('Contents/content.hpf') ||
      (mimetype && new TextDecoder().decode(mimetype).includes('hwp'))
    )
      return 'hwpx'
  } catch {
    return null
  }
  return null
}

export function checkDocumentTitle(raw: string): string {
  const title = raw.trim()
  if (title.length === 0 || title.length > DOCUMENT_LIMITS.title)
    throw invalidField('title', `제목은 1~${DOCUMENT_LIMITS.title}자입니다`)
  return title
}

export function checkDocumentNote(raw: string | null | undefined): string | null {
  const note = raw?.trim() ?? ''
  if (note.length > DOCUMENT_LIMITS.note)
    throw invalidField('note', `메모는 ${DOCUMENT_LIMITS.note}자까지입니다`)
  return note.length > 0 ? note : null
}

export function checkDocumentFileName(raw: string): string {
  const name = raw.trim().replace(/[\\/]/g, '_')
  if (name.length === 0) throw invalidField('fileName', '파일 이름이 필요합니다')
  return name.slice(-DOCUMENT_LIMITS.fileName)
}

export const documentRejected = (reason: string, message: string) =>
  new DomainError('attachment-rejected', message, { data: { reason } })
