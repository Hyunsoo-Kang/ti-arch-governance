import { zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { checkDocumentFileName, checkDocumentNote, checkDocumentTitle, detectDocument } from './document.js'

const zip = (names: string[], extra: Record<string, Uint8Array> = {}) =>
  zipSync({ ...Object.fromEntries(names.map((n) => [n, new Uint8Array([60])])), ...extra })
const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]
const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0))

describe('프로젝트 문서 형식(매직 바이트)', () => {
  it('PDF·Office·한글을 내용으로 가린다', () => {
    expect(detectDocument(new Uint8Array(ascii('%PDF-1.7')))).toBe('pdf')
    expect(detectDocument(zip(['word/document.xml']))).toBe('docx')
    expect(detectDocument(zip(['ppt/presentation.xml']))).toBe('pptx')
    expect(detectDocument(zip(['xl/workbook.xml']))).toBe('xlsx')
    expect(detectDocument(zip(['Contents/content.hpf']))).toBe('hwpx')
    expect(detectDocument(zip([], { mimetype: new TextEncoder().encode('application/hwp+zip') }))).toBe(
      'hwpx',
    )
    expect(detectDocument(new Uint8Array([...OLE, 0, 0, ...ascii('HWP Document File'), 0]))).toBe('hwp')
  })

  it('OLE인데 한글이 아니면 암호·옛 형식, 모르는 것은 null', () => {
    expect(detectDocument(new Uint8Array([...OLE, 0, 0, ...ascii('Microsoft Word')]))).toBe('encrypted')
    expect(detectDocument(zip(['readme.txt']))).toBeNull()
    expect(detectDocument(new Uint8Array(ascii('hello')))).toBeNull()
  })

  it('제목·메모·파일 이름 검사', () => {
    expect(checkDocumentTitle('  RFP  ')).toBe('RFP')
    expect(() => checkDocumentTitle('   ')).toThrow()
    expect(checkDocumentNote('  ')).toBeNull()
    expect(() => checkDocumentNote('가'.repeat(501))).toThrow()
    expect(checkDocumentFileName('a/b\\c.pdf')).toBe('a_b_c.pdf')
    expect(checkDocumentFileName(`${'가'.repeat(300)}.pdf`)).toHaveLength(200)
  })
})
