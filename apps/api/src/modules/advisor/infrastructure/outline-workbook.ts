import { outlineNumbers, outlinePageMark } from '@tig/rules'
import ExcelJS from 'exceljs'
import type { OutlineContentRecord } from '../domain/outline-content.js'
import type { OutlineRow } from '../domain/project-outline.js'

export interface WorkbookPrinciple {
  code: string
  name: string
  requirementId: string | null
}

const HEAD: Partial<ExcelJS.Style> = {
  font: { bold: true },
  fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE9ECEF' } },
  alignment: { vertical: 'middle', wrapText: true },
}
const MISSING: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDECC8' } }

/** 이름에서 맨 앞 `[번호]`를 뗀 제목 */
const titleOf = (p: WorkbookPrinciple) =>
  p.requirementId ? p.name.trim().replace(/^\[[^\]]*\]\s*/, '') : p.name

function sheetOf(book: ExcelJS.Workbook, name: string, columns: { header: string; width: number }[]) {
  const sheet = book.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] })
  sheet.columns = columns
  sheet.getRow(1).eachCell((cell) => Object.assign(cell, { style: HEAD }))
  return sheet
}

const wrap = (row: ExcelJS.Row) => {
  row.alignment = { vertical: 'top', wrapText: true }
}

/**
 * 072 조견표: 요구사항마다 제안서 어디서 다루는지. 둘째 시트는 목차 전체, 셋째는 장표마다의 내용이다.
 * 값은 모두 글로 넣는다(수식으로 읽히지 않는다)
 */
export async function outlineWorkbook(
  rows: readonly OutlineRow[],
  principles: readonly WorkbookPrinciple[],
  contents: readonly Pick<OutlineContentRecord, 'rowId' | 'body'>[] = [],
): Promise<Uint8Array> {
  const numbers = outlineNumbers(rows)
  const book = new ExcelJS.Workbook()

  const matrix = sheetOf(book, '조견표', [
    { header: '요구사항 번호', width: 18 },
    { header: '요구사항', width: 44 },
    { header: '원칙 번호', width: 16 },
    { header: '제안서 목차', width: 52 },
    { header: '비고', width: 14 },
  ])
  for (const p of principles) {
    const places = rows.flatMap((r, i) => (r.principles.includes(p.code) ? [`${numbers[i]} ${r.title}`] : []))
    const row = matrix.addRow([
      p.requirementId ?? '',
      titleOf(p),
      p.code,
      places.join('\n'),
      places.length === 0 ? '미배치' : '',
    ])
    wrap(row)
    if (places.length === 0) row.eachCell({ includeEmpty: true }, (cell) => (cell.fill = MISSING))
  }

  const names = new Map(principles.map((p) => [p.code, p.requirementId ?? p.code]))
  const toc = sheetOf(book, '제안서 목차', [
    { header: '번호', width: 10 },
    { header: '제목', width: 44 },
    { header: '작성 요지', width: 64 },
    { header: '요구사항', width: 32 },
    { header: '구분', width: 12 },
  ])
  rows.forEach((r, i) => {
    const row = toc.addRow([
      numbers[i],
      r.title,
      r.gist,
      r.principles.map((c) => names.get(c) ?? c).join(', '),
      r.fromRfp ? 'RFP 목차' : '추가',
    ])
    wrap(row)
    row.getCell(2).alignment = { vertical: 'top', wrapText: true, indent: r.level - 1 }
    if (r.level === 1) row.font = { bold: true }
  })

  const bodies = new Map(contents.flatMap((c) => (c.body ? [[c.rowId, c.body] as const] : [])))
  if (bodies.size > 0) {
    const sheet = sheetOf(book, '제안서 내용', [
      { header: '번호', width: 10 },
      { header: '제목', width: 40 },
      { header: '캐치프레이즈', width: 40 },
      { header: '소주제', width: 32 },
      { header: '내용', width: 90 },
    ])
    rows.forEach((r, i) => {
      const body = bodies.get(r.id)
      if (!body) return
      const pages = body.pages.length > 0 ? body.pages : [{ topic: '', lines: [] }]
      pages.forEach((page, n) =>
        wrap(
          sheet.addRow([
            numbers[i],
            `${r.title}${outlinePageMark(n, pages.length)}`,
            body.catchphrase,
            page.topic,
            page.lines.map((line) => `• ${line}`).join('\n'),
          ]),
        ),
      )
    })
  }
  return new Uint8Array(await book.xlsx.writeBuffer())
}
