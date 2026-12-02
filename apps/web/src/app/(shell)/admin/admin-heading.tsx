import { House } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { WordReveal } from '@/shared/ui/motion/word-reveal'
import { HERO_POSITION } from '@/shared/ui/hero-images'
import { StatusScreen } from '@/shared/ui/status-screen'

export function AdminHeading({
  title,
  lead,
  action,
  leading,
  eyebrow = 'ADMIN',
  image = '/images/kv-tech.jpg',
  compact = false,
  wrapTitle = false,
}: {
  title: string
  lead?: string | undefined
  action?: ReactNode
  leading?: ReactNode
  eyebrow?: string
  image?: string
  /** 데스크톱에서 낮은 히어로(한 화면에 본문을 담는 읽기 화면용). 모바일은 그대로 */
  compact?: boolean
  /** 모바일에서 긴 제목을 두 줄까지 보이고 머리 높이를 내용에 맞춘다(상세 화면용) */
  wrapTitle?: boolean
}) {
  return (
    <section
      data-page-hero
      className={cn(
        'relative isolate -mt-16 h-[264px] shrink-0 overflow-hidden text-white',
        compact ? 'lg:h-[9.5rem]' : 'lg:h-60',
        wrapTitle && 'max-md:h-auto max-md:min-h-[264px]',
      )}
    >
      <img
        src={image}
        alt=""
        className="m-hero-in absolute inset-0 -z-20 size-full object-cover"
        style={{ objectPosition: HERO_POSITION[image] ?? '60% 45%' }}
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-r from-navy/90 via-navy/60 to-navy/20"
      />
      <div
        aria-hidden
        className={cn(
          'absolute inset-x-0 bottom-0 -z-10 h-6 bg-gradient-to-b from-transparent to-background md:h-16',
          compact && 'lg:h-4',
        )}
      />
      <div
        className={cn(
          'flex h-full flex-col gap-4 px-4 pt-24 pb-9 sm:px-6 md:flex-row md:justify-between lg:px-8',
          compact && 'lg:items-center lg:pt-16 lg:pb-3',
        )}
      >
        <div className="flex min-w-0 items-center gap-5">
          {leading}
          <div className="min-w-0">
            <p className="m-wipe-right text-xs font-bold tracking-[0.3em] text-cyan">{eyebrow}</p>
            <h1
              className={cn(
                'mt-2 truncate text-3xl font-black drop-shadow-sm',
                compact && 'lg:mt-1 lg:text-2xl',
                wrapTitle && 'max-md:line-clamp-2 max-md:text-2xl max-md:break-keep max-md:whitespace-normal',
              )}
            >
              <WordReveal text={title} />
            </h1>
            {lead ? (
              <p
                className={cn(
                  'mt-2 line-clamp-2 max-w-2xl text-sm leading-relaxed text-white/80',
                  compact && 'lg:sr-only',
                )}
              >
                {lead}
              </p>
            ) : null}
          </div>
        </div>
        {action ? (
          <div className={cn('shrink-0 md:self-center md:pb-4', compact && 'lg:pb-0')}>{action}</div>
        ) : null}
      </div>
    </section>
  )
}

/** 접근 거부(403): 점 구가 403을 쓰고, 왜 막혔는지와 다음 행동을 알려 준다 */
export function AdminForbidden({ message }: { message: string }) {
  const t = useTranslations('systemPages')
  return (
    <StatusScreen
      alert
      sphereText="403"
      sphereLabel={t('forbidden.sphere')}
      eyebrow={t('forbidden.eyebrow')}
      title={t('forbidden.title')}
      lead={`${message} ${t('forbidden.request')}`}
      actions={
        <Button asChild className="rounded-full">
          <Link href="/">
            <House aria-hidden className="size-4" />
            {t('home')}
          </Link>
        </Button>
      }
    />
  )
}
