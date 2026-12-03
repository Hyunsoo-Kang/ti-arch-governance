import 'server-only'
import { serverApi } from '@/shared/lib/api/server'
import { principleOptions } from '../principles/principle-options'

export async function baselineOptions() {
  const [options, { data: terms }] = await Promise.all([
    principleOptions(),
    (await serverApi()).GET('/api/v1/taxonomy/terms', { params: { query: { scheme: 'tech_category' } } }),
  ])
  const categories = (terms ?? []).map((term) => ({
    id: term.id,
    label: term.label,
    parentId: term.parentId,
    specTemplate: term.specTemplate,
  }))
  return { ...options, categories }
}
