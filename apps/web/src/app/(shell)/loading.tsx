import { PageSkeleton } from '@/shared/ui/skeleton'

/** 서버 데이터를 받는 동안(페이지 전환) 보이는 전체 폭 스켈레톤 */
export default function Loading() {
  return <PageSkeleton aside={false} />
}
