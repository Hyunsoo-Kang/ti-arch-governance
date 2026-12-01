import { LoadingStatus, Skeleton } from '@/shared/ui/skeleton'

/** 현황판 자리 잡기: 계기판·등급 띠·근거 막대와 같은 자리·높이(docs/guides/loading-states.md) */
export function DashboardSkeleton() {
  return (
    <div aria-busy className="flex flex-col gap-8">
      <LoadingStatus />
      <div
        aria-hidden
        className="grid h-[248px] gap-8 rounded-2xl bg-navy/90 px-6 py-7 md:grid-cols-[260px_minmax(0,1fr)] lg:px-8"
      >
        <div className="flex flex-col items-center justify-center gap-3">
          <Skeleton className="h-[120px] w-[220px] rounded-t-full bg-white/10" />
          <Skeleton className="h-2.5 w-[96px] bg-white/10" />
        </div>
        <div className="flex flex-col justify-center gap-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex flex-col gap-2">
                <Skeleton className="h-2.5 w-[64px] bg-white/10" />
                <Skeleton className="h-7 w-[48px] bg-white/10" />
              </div>
            ))}
          </div>
          <Skeleton className="h-2.5 w-full bg-white/10" />
        </div>
      </div>
      <div aria-hidden className="flex flex-col gap-4">
        <Skeleton className="h-5 w-[160px]" />
        <div className="flex flex-col divide-y border-y">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-4 py-3">
              <Skeleton className="h-3.5 w-[96px]" />
              <Skeleton className={i === 0 ? 'h-7 flex-1' : 'h-5 flex-1'} />
              <Skeleton className="h-3 w-[96px]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
