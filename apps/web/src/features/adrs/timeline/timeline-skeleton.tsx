import { useTranslations } from 'next-intl'
import { LoadingStatus, Skeleton } from '@/shared/ui/skeleton'

export function TimelineSkeleton() {
  const t = useTranslations('adrs.timeline')
  return (
    <div className="flex flex-col">
      <LoadingStatus label={t('loading')} />
      {[0, 1].map((group) => (
        <div key={group} aria-hidden className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-8 border-b py-6">
          <div className="flex flex-col items-end gap-2">
            <Skeleton className="h-7 w-10" />
            <Skeleton className="h-2.5 w-14" />
          </div>
          <div className="flex flex-col gap-4">
            {[0, 1].map((row) => (
              <div key={row} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-4">
                <Skeleton className="h-3 w-9" />
                <div className="flex flex-col gap-2">
                  <Skeleton className={row ? 'h-3.5 w-[220px]' : 'h-3.5 w-[300px]'} />
                  <Skeleton className="h-2.5 w-[120px] opacity-60" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
