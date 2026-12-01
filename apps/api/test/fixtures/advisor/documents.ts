import { strToU8, zipSync } from 'fflate'

/** 007 첨부 추출·통합 테스트용 작은 문서(research R14) */
export const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])

export function pptx(slides: { text: string[]; image?: boolean }[]): Uint8Array {
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8('<Types/>'),
    'ppt/presentation.xml': strToU8('<p:presentation/>'),
  }
  slides.forEach((s, i) => {
    const n = i + 1
    files[`ppt/slides/slide${n}.xml`] = strToU8(
      `<p:sld><p:sp>${s.text.map((t) => `<a:p><a:r><a:t>${t}</a:t></a:r></a:p>`).join('')}</p:sp></p:sld>`,
    )
    if (s.image) {
      files[`ppt/slides/_rels/slide${n}.xml.rels`] = strToU8(
        `<Relationships><Relationship Target="../media/image${n}.png"/><Relationship Target="../media/chart${n}.emf"/></Relationships>`,
      )
      files[`ppt/media/image${n}.png`] = PNG
      files[`ppt/media/chart${n}.emf`] = new Uint8Array([1])
    }
  })
  return zipSync(files)
}

export function docx(paragraphs: string[], image = false): Uint8Array {
  return zipSync({
    '[Content_Types].xml': strToU8('<Types/>'),
    'word/document.xml': strToU8(
      `<w:document><w:body>${paragraphs.map((p) => `<w:p><w:r><w:t xml:space="preserve">${p}</w:t></w:r></w:p>`).join('')}</w:body></w:document>`,
    ),
    ...(image ? { 'word/media/image1.jpeg': new Uint8Array([0xff, 0xd8, 0xff, 0xe0]) } : {}),
  })
}

/** 쪽마다 글 한 줄인 최소 PDF */
export function pdf(pages: string[]): Uint8Array {
  const objects: string[] = []
  const kids = pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')
  objects.push('<< /Type /Catalog /Pages 2 0 R >>')
  objects.push(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`)
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  pages.forEach((text, i) => {
    const content = `BT /F1 12 Tf 72 720 Td (${text}) Tj ET`
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`,
    )
    objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`)
  })
  let body = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((o, i) => {
    offsets.push(body.length)
    body += `${i + 1} 0 obj\n${o}\nendobj\n`
  })
  const xref = body.length
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return strToU8(body)
}
