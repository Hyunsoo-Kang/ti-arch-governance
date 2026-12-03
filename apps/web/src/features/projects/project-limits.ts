import type { ProjectView } from './project-filters'

export const PAGE_SIZE: Record<ProjectView, number> = { rows: 12, table: 20 }
export const SEARCH_DEBOUNCE_MS = 300
export const STAGGER_CAP = 8
export const ROW_SIGNALS_SHOWN = 3
export const REASON_REFS_SHOWN = 6
export const DECISIONS_SHOWN = 8
export const DUE_ITEMS_SHOWN = 6
export const DUE_SOON_DAYS = 14

export const PROJECT_CODE_PATTERN = /^[A-Z0-9][A-Z0-9-]{1,19}$/
export const MAX_LENGTH = { code: 20, name: 80, description: 500 } as const
export const MAX_SYSTEMS = 50
export const OPTIONS_STALE_MS = 60_000
export const SAVED_FLASH_MS = 600
