import 'server-only'
import { serverApi } from '@/shared/lib/api/server'
import { principleOptions } from '../principles/principle-options'

export async function baselineOptions() {
  const [options, { data: terms }] = await Promise.all([
    principleOptions(),
    (await serverApi()).GET('/api/v1/taxonomy/terms', { params: { query: { scheme: 'tech_category' } } }),
  ])
  return { ...options, categories: terms ?? [] }
}
