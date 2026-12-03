export type UserFilter = 'all' | 'unassigned' | 'active' | 'inactive'
export const USER_FILTERS: readonly UserFilter[] = ['all', 'unassigned', 'active', 'inactive']
export const isUserFilter = (value: string): value is UserFilter => USER_FILTERS.some((f) => f === value)
