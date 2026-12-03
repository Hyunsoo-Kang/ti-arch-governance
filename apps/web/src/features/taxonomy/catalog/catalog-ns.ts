export type CatalogNamespace = 'taxonomy.technology' | 'taxonomy.system'

export interface CatalogEntry {
  id: string
  name: string
  aliases: string[]
  active: boolean
  mergedInto: { name: string } | null
}
