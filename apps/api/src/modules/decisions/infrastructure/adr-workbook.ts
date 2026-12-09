import ExcelJS from 'exceljs'
import { validateAdrWorkbookArchive } from './adr-workbook-archive.js'
import { checkLines, checkOption, checkText, checkTitle, LIMITS, OPTIONS_MAX } from '../domain/adr-body.js'
import { ADR_IMPORT_FILE_LIMIT } from '../domain/adr-import-limits.js'
import { parseAdrImportScope } from '../domain/adr-import-scope.js'
import { ARCHITECT_AREAS } from '../../../shared/authz/subject.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import type { AdrDraftChange, CreateAdrInput } from '../application/adr-writer.js'

const ADR_HEADERS = [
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
] as const
const OPTION_HEADERS = ['ADR 임시 번호', '대안 키', '대안 이름', '대안 설명', '장점', '단점'] as const
const ADR_LIMIT = 10

interface WorkbookIssue {
  sheet?: string
  address?: string
  message: string
}

interface InputRow {
  number: number
  values: string[]
}

interface WorkbookAdr {
  key: string
  row: number
  create: CreateAdrInput
  draft: Omit<AdrDraftChange, 'systemIds' | 'technologyIds'>
  systemNames: string[]
  technologyNames: string[]
}

function issue(sheet: string, row: number, column: number, message: string): WorkbookIssue {
  return { sheet, address: `${String.fromCharCode(65 + column)}${row}`, message }
}

function lines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

function readRows(
  book: ExcelJS.Workbook,
  sheetName: string,
  headers: readonly string[],
  issues: WorkbookIssue[],
): InputRow[] {
  const sheet = book.getWorksheet(sheetName)
  if (!sheet) {
    issues.push({ sheet: sheetName, message: '필수 시트가 없습니다' })
    return []
  }
  headers.forEach((header, index) => {
    if (sheet.getRow(1).getCell(index + 1).value !== header)
      issues.push(issue(sheetName, 1, index, `머리글은 '${header}'이어야 합니다`))
  })
  const rows: InputRow[] = []
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return
    const values = headers.map((header, index) => {
      const cell = row.getCell(index + 1)
      if (cell.value == null) return ''
      if (typeof cell.value === 'string') return cell.value.trim()
      issues.push(issue(sheetName, rowNumber, index, `${header}에는 수식 대신 텍스트를 입력해 주세요`))
      return ''
    })
    if (values.some(Boolean)) rows.push({ number: rowNumber, values })
  })
  return rows
}

function checked<T>(run: () => T, issues: WorkbookIssue[], location: WorkbookIssue): T | undefined {
  try {
    return run()
  } catch (error) {
    if (!(error instanceof DomainError)) throw error
    issues.push({ ...location, message: error.details.errors?.[0]?.message ?? error.message })
    return undefined
  }
}

export async function parseAdrWorkbook(
  bytes: Uint8Array,
): Promise<{ rows: WorkbookAdr[]; issues: WorkbookIssue[] }> {
  const issues: WorkbookIssue[] = []
  const rows: WorkbookAdr[] = []
  if (bytes.byteLength > ADR_IMPORT_FILE_LIMIT)
    return { rows, issues: [{ message: '파일은 2MB 이하이어야 합니다' }] }
  const archiveError = await validateAdrWorkbookArchive(bytes)
  if (archiveError) return { rows, issues: [{ message: archiveError }] }
  const book = new ExcelJS.Workbook()
  try {
    await book.xlsx.load(Uint8Array.from(bytes).buffer)
  } catch {
    return { rows, issues: [{ message: '올바른 XLSX 파일을 선택해 주세요' }] }
  }

  const adrRows = readRows(book, 'ADR', ADR_HEADERS, issues)
  const optionRows = readRows(book, '대안', OPTION_HEADERS, issues)
  if (issues.length) return { rows, issues }
  if (!adrRows.length || adrRows.length > ADR_LIMIT)
    return {
      rows,
      issues: [
        { sheet: 'ADR', message: `ADR은 1~${ADR_LIMIT}건이어야 합니다. 현재 ${adrRows.length}건입니다` },
      ],
    }

  const keys = new Set<string>()
  for (const { number, values } of adrRows) {
    const key = values[0] ?? ''
    if (!key || keys.has(key)) issues.push(issue('ADR', number, 0, '고유한 ADR 임시 번호를 입력해 주세요'))
    keys.add(key)
  }
  const optionsByAdr = new Map<string, Map<string, AdrDraftChange['options'][number]>>()
  for (const { number, values } of optionRows) {
    const [key = '', optionKey = '', name = '', description = '', pros = '', cons = ''] = values
    if (!key || !keys.has(key)) {
      issues.push(issue('대안', number, 0, 'ADR 시트에 해당 임시 번호가 없습니다'))
      continue
    }
    const options = optionsByAdr.get(key) ?? new Map<string, AdrDraftChange['options'][number]>()
    optionsByAdr.set(key, options)
    if (!optionKey || options.has(optionKey)) {
      issues.push(issue('대안', number, 1, '같은 ADR 안에서 고유한 대안 키를 입력해 주세요'))
      continue
    }
    if (options.size >= OPTIONS_MAX) {
      issues.push(issue('대안', number, 1, `대안은 ADR당 최대 ${OPTIONS_MAX}개입니다`))
      continue
    }
    const option = { name, description, pros: lines(pros), cons: lines(cons) }
    const fields = ['name', 'description', 'pros', 'cons'] as const
    fields.forEach((field, index) => {
      const location = issue('대안', number, index + 2, '')
      checked(
        () => checkOption({ name: field === 'name' ? name : '대안', [field]: option[field] }, 0),
        issues,
        location,
      )
    })
    options.set(optionKey, option)
  }

  for (const { number, values } of adrRows) {
    const [
      key = '',
      rawTitle = '',
      areaText = '',
      scopeText = '',
      systems = '',
      technologies = '',
      context = '',
      drivers = '',
      selected = '',
      rationale = '',
      positive = '',
      negative = '',
      risks = '',
    ] = values
    const title = checked(() => checkTitle(rawTitle), issues, issue('ADR', number, 1, ''))
    if (!rawTitle) issues.push(issue('ADR', number, 1, 'ADR 제목을 입력해 주세요'))
    const area = ARCHITECT_AREAS.find((value) => value === areaText.toUpperCase())
    if (!area) issues.push(issue('ADR', number, 2, '주 아키텍처 영역은 AA, TA, DA 중 하나입니다'))
    const scope = parseAdrImportScope(scopeText)
    if (!scope) issues.push(issue('ADR', number, 3, '적용 범위를 올바르게 입력해 주세요'))
    const systemNames = lines(systems)
    const technologyNames = lines(technologies)
    if (systemNames.length > 10) issues.push(issue('ADR', number, 4, '시스템은 최대 10개입니다'))
    if (technologyNames.length > 30) issues.push(issue('ADR', number, 5, '기술은 최대 30개입니다'))
    checked(() => checkText(context, 'context', LIMITS.CONTEXT_MAX), issues, issue('ADR', number, 6, ''))
    checked(
      () => checkText(rationale, 'rationale', LIMITS.RATIONALE_MAX),
      issues,
      issue('ADR', number, 9, ''),
    )
    const readLines = (value: string, field: string, column: number) =>
      checked(() => checkLines(lines(value), field), issues, issue('ADR', number, column, '')) ?? []
    const options = optionsByAdr.get(key) ?? new Map<string, AdrDraftChange['options'][number]>()
    const selectedIndex = [...options.keys()].indexOf(selected)
    if (selected && selectedIndex < 0)
      issues.push(issue('ADR', number, 8, '선택한 대안 키가 대안 시트에 없습니다'))
    if (rationale && !selected)
      issues.push(issue('ADR', number, 8, '결정 이유를 입력했다면 선택한 대안 키를 지정해 주세요'))
    const normalizedDrivers = readLines(drivers, 'drivers', 7)
    const consequences = {
      positive: readLines(positive, 'positive', 10),
      negative: readLines(negative, 'negative', 11),
      risks: readLines(risks, 'risks', 12),
    }
    if (!title || !area || !scope) continue
    rows.push({
      key,
      row: number,
      create: { title, area, scope },
      systemNames,
      technologyNames,
      draft: {
        title,
        scope,
        context,
        drivers: normalizedDrivers,
        options: [...options.values()],
        consequences,
        decision: selectedIndex < 0 ? null : { optionKey: `index:${selectedIndex}`, rationale },
        grounds: [],
        supersedes: [],
      },
    })
  }
  return { rows, issues }
}
