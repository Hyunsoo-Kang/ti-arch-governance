import { House } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Button } from './button'
import { StatusScreen } from './status-screen'

/** 없는 화면(404) */
export function NotFoundScreen({ fullHeight = false }: { fullHeight?: boolean }) {
  const t = useTranslations('systemPages')
  return (
    <StatusScreen
      fullHeight={fullHeight}
      sphereText="404"
      sphereLabel={t('notFound.sphere')}
      eyebrow={t('notFound.eyebrow')}
      title={t('notFound.title')}
      lead={t('notFound.lead')}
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
