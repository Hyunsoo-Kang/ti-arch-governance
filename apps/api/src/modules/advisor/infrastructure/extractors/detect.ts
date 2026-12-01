import { unzipSync } from 'fflate'

export type MediaType = 'pdf' | 'docx' | 'pptx' | 'png' | 'jpeg'

export const MIME: Record<MediaType, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  png: 'image/png',
  jpeg: 'image/jpeg',
}

const starts = (bytes: Uint8Array, sig: number[]) => sig.every((b, i) => bytes[i] === b)

/**
 * 매직 바이트로 실제 형식(data-model AiAttachment.media_type). 암호 걸린 Office 문서·옛 형식은 OLE 컨테이너라 encrypted로 본다.
 * 알 수 없으면 null.
 */
export function detect(bytes: Uint8Array): MediaType | 'encrypted' | null {
  if (starts(bytes, [0x25, 0x50, 0x44, 0x46])) return 'pdf'
  if (starts(bytes, [0x89, 0x50, 0x4e, 0x47])) return 'png'
  if (starts(bytes, [0xff, 0xd8, 0xff])) return 'jpeg'
  if (starts(bytes, [0xd0, 0xcf, 0x11, 0xe0])) return 'encrypted'
  if (starts(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    try {
      const names = Object.keys(
        unzipSync(bytes, {
          filter: (f) =>
            f.name === '[Content_Types].xml' ||
            f.name.startsWith('ppt/presentation') ||
            f.name === 'word/document.xml',
        }),
      )
      if (names.some((n) => n.startsWith('ppt/'))) return 'pptx'
      if (names.includes('word/document.xml')) return 'docx'
    } catch {
      return null
    }
  }
  return null
}
