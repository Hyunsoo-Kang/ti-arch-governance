'use client'

import { House, RotateCcw } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import { Button } from './button'
import { probeHealth, type ServerHealth } from './server-health'
import { StatusScreen } from './status-screen'

/** 서버가 꺼져 있을 때 다시 확인하는 간격. 돌아오면 저절로 화면을 다시 불러온다 */
const RECHECK_MS = 5_000

/** 개발 서버에서는 메시지가 보이므로 바로 안다. 운영에서는 가려져 있어 probeHealth로 확인한다 */
function looksLikeConnectionError(error: Error): boolean {
  return /fetch failed|failed to fetch|ECONNREFUSED|NetworkError|network/i.test(
    `${error.name} ${error.message}`,
  )
}

/**
 * 오류 화면. 브라우저에서 API 상태를 직접 확인해 원인을 나눠 보이고(API 꺼짐·DB 끊김·화면 오류),
 * 서버가 꺼진 경우엔 돌아오는지 계속 확인해 저절로 이어 간다. 오류 내용은 콘솔에, 화면엔 문의용 번호만
 */
export function ErrorScreen({
  error,
  reset,
  fullHeight = false,
}: {
  error: Error & { digest?: string }
  reset: () => void
  fullHeight?: boolean
}) {
  const t = useTranslations('systemPages')
  const router = useRouter()
  const [recovering, startTransition] = useTransition()
  const [health, setHealth] = useState<ServerHealth | 'checking'>(
    looksLikeConnectionError(error) ? 'api-down' : 'checking',
  )

  const wasDown = useRef(false)

  useEffect(() => {
    console.error(error)
  }, [error])

  // 서버 컴포넌트 오류는 reset만으로는 같은 결과를 다시 그린다 — 서버 데이터를 다시 받아 오며 함께 되살린다
  const recover = useCallback(() => {
    startTransition(() => {
      router.refresh()
      reset()
    })
  }, [router, reset])

  useEffect(() => {
    const abort = new AbortController()
    let timer: number | undefined
    const check = async () => {
      const next = await probeHealth(abort.signal)
      if (abort.signal.aborted) return
      // 꺼져 있던 서버가 돌아왔다 — 저절로 이어 간다
      if (wasDown.current && next === 'up') recover()
      wasDown.current = next !== 'up'
      setHealth(next)
      if (next !== 'up') timer = window.setTimeout(() => void check(), RECHECK_MS)
    }
    void check()
    return () => {
      abort.abort()
      window.clearTimeout(timer)
    }
  }, [recover])

  const down = health === 'api-down' || health === 'db-down'
  const copy = health === 'api-down' ? 'offline' : health === 'db-down' ? 'dbDown' : 'error'
  return (
    <StatusScreen
      alert
      fullHeight={fullHeight}
      tone="danger"
      sphereText="!"
      sphereLabel={t('error.sphere')}
      eyebrow={t(`${copy}.eyebrow`)}
      title={t(`${copy}.title`)}
      lead={t(`${copy}.lead`)}
      actions={
        <>
          <Button type="button" className="rounded-full" disabled={recovering} onClick={recover}>
            <RotateCcw aria-hidden className={recovering ? 'size-4 animate-spin' : 'size-4'} />
            {t('retry')}
          </Button>
          <Button asChild variant="outline" className="rounded-full">
            <Link href="/">
              <House aria-hidden className="size-4" />
              {t('home')}
            </Link>
          </Button>
        </>
      }
      detail={
        <span className="flex flex-col gap-1.5">
          {down ? (
            <span role="status" className="inline-flex items-center gap-2">
              <span aria-hidden className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-st-waiver/70" />
                <span className="relative inline-flex size-2 rounded-full bg-st-waiver" />
              </span>
              {t('watching')}
            </span>
          ) : null}
          {error.digest ? <span className="font-mono">{t('reference', { id: error.digest })}</span> : null}
        </span>
      }
    />
  )
}
