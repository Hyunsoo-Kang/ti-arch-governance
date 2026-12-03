'use client'

import { House, RotateCcw } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect } from 'react'
import { Button } from './button'
import { StatusScreen } from './status-screen'

/** fetch 자체가 실패했는지(서버 꺼짐·네트워크 끊김). 서버 렌더에서는 메시지가 가려지므로 이름·문구로 판단한다 */
function isConnectionError(error: Error): boolean {
  return /fetch failed|failed to fetch|ECONNREFUSED|NetworkError|network/i.test(
    `${error.name} ${error.message}`,
  )
}

/** 오류 내용은 콘솔에 남기고, 화면에는 문의용 번호(digest)만 보인다 */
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
  useEffect(() => {
    console.error(error)
  }, [error])
  const offline = isConnectionError(error)
  return (
    <StatusScreen
      alert
      fullHeight={fullHeight}
      tone="danger"
      sphereText="!"
      sphereLabel={t('error.sphere')}
      eyebrow={offline ? t('offline.eyebrow') : t('error.eyebrow')}
      title={offline ? t('offline.title') : t('error.title')}
      lead={offline ? t('offline.lead') : t('error.lead')}
      actions={
        <>
          <Button type="button" className="rounded-full" onClick={reset}>
            <RotateCcw aria-hidden className="size-4" />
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
      detail={error.digest ? <span className="font-mono">{t('reference', { id: error.digest })}</span> : null}
    />
  )
}
