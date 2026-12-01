import { strToU8 } from 'fflate'
import { docx, PNG, pdf, pptx } from '../../../../../test/fixtures/advisor/documents.js'
import { describe, expect, it } from 'vitest'
import { detect } from './detect.js'
import { readDocx, readPptx } from './office.js'
import { readPdf } from './pdf.js'

describe('첨부 추출 (007 R7, data-model AiAttachment)', () => {
  it('매직 바이트로 형식을 가린다', () => {
    expect(detect(pdf(['a']))).toBe('pdf')
    expect(detect(PNG)).toBe('png')
    expect(detect(new Uint8Array([0xff, 0xd8, 0xff, 0xe1]))).toBe('jpeg')
    expect(detect(pptx([{ text: ['x'] }]))).toBe('pptx')
    expect(detect(docx(['x']))).toBe('docx')
    expect(detect(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0]))).toBe('encrypted')
    expect(detect(strToU8('hello'))).toBeNull()
  })

  it('PPTX: 슬라이드 순서대로 글과 png·jpg 그림만', () => {
    const pages = readPptx(
      pptx([{ text: ['구성도', 'WAS → DB'], image: true }, { text: ['일정 &amp; 범위'] }]),
    )
    expect(pages.map((p) => p.text)).toEqual(['구성도\nWAS → DB', '일정 & 범위'])
    expect(pages[0]?.images.map((i) => i.name)).toEqual(['image1.png'])
    expect(pages[1]?.images).toEqual([])
  })

  it('DOCX: 단락 글과 그림', () => {
    const [page] = readDocx(docx(['요구사항 1', '요구사항 2'], true))
    expect(page?.text).toBe('요구사항 1\n요구사항 2')
    expect(page?.images[0]?.mediaType).toBe('image/jpeg')
  })

  it('PDF: 쪽별 글과 쪽 수', async () => {
    const { pages } = await readPdf(pdf(['Hello page one', 'Second page']))
    expect(pages).toHaveLength(2)
    expect(pages[0]).toContain('Hello page one')
  })
})
