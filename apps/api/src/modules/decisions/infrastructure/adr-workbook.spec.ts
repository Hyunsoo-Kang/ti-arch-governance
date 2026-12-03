import { readFile } from 'node:fs/promises'
import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'
import { parseAdrWorkbook } from './adr-workbook.js'

async function workbook(adrs: ExcelJS.CellValue[][], options: ExcelJS.CellValue[][] = []) {
  const book = new ExcelJS.Workbook()
  book
    .addWorksheet('ADR')
    .addRows([
      [
        'ADR 임시 번호',
        'ADR 제목',
        '주 아키텍처 영역',
        '적용 범위',
        '대상 시스템',
        '관련 기술',
        '배경',
        '결정 동인',
        '선택한 대안 키',
        '결정 이유',
        '좋은 점',
        '나쁜 점',
        '위험',
      ],
      ...adrs,
    ])
  book
    .addWorksheet('대안')
    .addRows([['ADR 임시 번호', '대안 키', '대안 이름', '대안 설명', '장점', '단점'], ...options])
  return new Uint8Array(await book.xlsx.writeBuffer())
}

describe('ADR 한글 XLSX 양식', () => {
  it('배포 템플릿을 파싱하고 사용자가 같은 양식에 입력한 내용을 읽는다', async () => {
    const template = await readFile(
      new URL('../../../../../web/public/templates/adr-import-v1.xlsx', import.meta.url),
    )
    expect((await parseAdrWorkbook(template)).issues).toEqual([
      { sheet: 'ADR', message: 'ADR은 1~10건이어야 합니다. 현재 0건입니다' },
    ])
    const book = new ExcelJS.Workbook()
    await book.xlsx.load(Uint8Array.from(template).buffer)
    const sheet = book.getWorksheet('ADR')
    if (!sheet) throw new Error('배포 템플릿에 ADR 시트가 없습니다')
    sheet.getRow(2).values = ['A001', '주문 이벤트 전달', 'TA', '금융']
    const result = await parseAdrWorkbook(new Uint8Array(await book.xlsx.writeBuffer()))
    expect(result.issues).toEqual([])
    expect(result.rows[0]?.create.title).toBe('주문 이벤트 전달')
  })

  it('압축된 파일이 작아도 압축 해제 한도를 넘는 양식은 거부한다', async () => {
    const book = new ExcelJS.Workbook()
    const sheet = book.addWorksheet('안내')
    for (let index = 0; index < 300; index += 1) sheet.addRow([`${index}${'a'.repeat(30000)}`])
    const bytes = new Uint8Array(await book.xlsx.writeBuffer())
    expect(bytes.length).toBeLessThan(2 * 1024 * 1024)
    expect((await parseAdrWorkbook(bytes)).issues[0]?.message).toContain('압축 해제 크기')
  })
  it('빈 행을 건너뛰고 원본 Excel 행과 선택한 대안 순서를 보존한다', async () => {
    const input = await workbook(
      [
        [],
        [
          'A001',
          '이벤트 전달',
          'TA',
          '금융, 항공',
          '주문 플랫폼',
          'Apache Kafka',
          '배경',
          '동인',
          'KAFKA',
          '이유',
        ],
      ],
      [
        ['A001', 'HTTP', 'HTTP'],
        ['A001', 'KAFKA', 'Kafka'],
      ],
    )
    const result = await parseAdrWorkbook(input)
    expect(result.issues).toEqual([])
    expect(result.rows[0]).toMatchObject({
      key: 'A001',
      row: 3,
      create: { area: 'TA', scope: { kind: 'divisions', codes: ['AIR', 'FIN'] } },
      draft: { decision: { optionKey: 'index:1' } },
      technologyNames: ['Apache Kafka'],
    })
  })

  it.each([10, 11])('ADR %i건의 파일 한도를 적용한다', async (count) => {
    const input = await workbook(
      Array.from({ length: count }, (_, i) => [`A${i}`, `제목 ${i}`, 'AA', '금융']),
    )
    const result = await parseAdrWorkbook(input)
    expect(result.rows.length).toBe(count === 10 ? 10 : 0)
    expect(result.issues.length).toBe(count === 10 ? 0 : 1)
  })

  it('대안 연결과 범위 오류에 실제 셀 위치를 붙인다', async () => {
    const input = await workbook(
      [['A001', '', 'TA', '전사 공통, 금융', '', '', '', '', 'UNKNOWN']],
      [['A099', 'HTTP', 'HTTP']],
    )
    const result = await parseAdrWorkbook(input)
    expect(result.issues.map(({ sheet, address }) => `${sheet}!${address}`)).toEqual([
      '대안!A2',
      'ADR!B2',
      'ADR!D2',
      'ADR!I2',
    ])
  })

  it('수식에 저장된 결과를 텍스트로 받아들이지 않는다', async () => {
    const input = await workbook([['A001', { formula: '"제목"', result: '제목' }, 'TA', '금융']])
    const result = await parseAdrWorkbook(input)
    expect(result.issues[0]).toMatchObject({ sheet: 'ADR', address: 'B2' })
    expect(result.rows).toEqual([])
  })
})
