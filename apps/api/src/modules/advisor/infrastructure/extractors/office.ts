import { unzipSync } from 'fflate'

/** 슬라이드(또는 문서 한 덩어리)의 글과 들어 있는 그림 */
export interface Page {
  no: number
  text: string
  images: { mediaType: 'image/png' | 'image/jpeg'; data: Uint8Array; name: string }[]
}

const decoder = new TextDecoder()
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) =>
    e.startsWith('#x')
      ? String.fromCodePoint(parseInt(e.slice(2), 16))
      : e.startsWith('#')
        ? String.fromCodePoint(Number(e.slice(1)))
        : (ENTITIES[e] ?? m),
  )

/** 단락(a:p / w:p)마다 글(a:t / w:t)을 이어 붙인다 */
function textOf(xml: string, prefix: 'a' | 'w'): string {
  const paragraphs = xml.split(new RegExp(`</${prefix}:p>`))
  return paragraphs
    .map((p) =>
      [...p.matchAll(new RegExp(`<${prefix}:t(?:\\s[^>]*)?>([^<]*)</${prefix}:t>`, 'g'))]
        .map((m) => decode(m[1] ?? ''))
        .join(''),
    )
    .map((p) => p.trim())
    .filter(Boolean)
    .join('\n')
}

const imageType = (name: string): 'image/png' | 'image/jpeg' | null =>
  /\.png$/i.test(name) ? 'image/png' : /\.jpe?g$/i.test(name) ? 'image/jpeg' : null

/** PPTX: 슬라이드 번호 순서로 글(도형 안 글 포함)과 그 슬라이드의 그림(png·jpg만, research R7) */
export function readPptx(bytes: Uint8Array): Page[] {
  const files = unzipSync(bytes)
  const slides = Object.keys(files)
    .map((name) => /^ppt\/slides\/slide(\d+)\.xml$/.exec(name))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => Number(m[1]))
    .sort((a, b) => a - b)
  return slides.map((no, index) => {
    const xml = decoder.decode(files[`ppt/slides/slide${no}.xml`])
    const rels = files[`ppt/slides/_rels/slide${no}.xml.rels`]
    const targets = rels
      ? [...decoder.decode(rels).matchAll(/Target="\.\.\/media\/([^"]+)"/g)].map((m) => m[1] ?? '')
      : []
    const images = [...new Set(targets)].flatMap((name) => {
      const type = imageType(name)
      const data = files[`ppt/media/${name}`]
      return type && data ? [{ mediaType: type, data, name }] : []
    })
    return { no: index + 1, text: textOf(xml, 'a'), images }
  })
}

/** DOCX: 본문 글 한 덩어리와 들어 있는 그림(쪽 개념이 없어 1쪽으로 본다) */
export function readDocx(bytes: Uint8Array): Page[] {
  const files = unzipSync(bytes)
  const doc = files['word/document.xml']
  if (!doc) throw new Error('word/document.xml 없음')
  const images = Object.keys(files)
    .filter((n) => n.startsWith('word/media/'))
    .flatMap((n) => {
      const type = imageType(n)
      const data = files[n]
      return type && data ? [{ mediaType: type, data, name: n.slice('word/media/'.length) }] : []
    })
  return [{ no: 1, text: textOf(decoder.decode(doc), 'w'), images }]
}
