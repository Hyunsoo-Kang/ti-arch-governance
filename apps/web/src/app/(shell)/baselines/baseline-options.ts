import 'server-only'
import { serverApi } from '@/shared/lib/api/server'
import { principleOptions } from '../principles/principle-options'

/** 기준선 화면 공통 선택지: 쓸 수 있는 영역·부문(원칙과 같은 규칙)과 기술 카테고리 */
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
