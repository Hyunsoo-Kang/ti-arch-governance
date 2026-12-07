import { Pencil, Plus } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { routes } from '@/shared/lib/routes'
import { Button, heroButtonClass } from '@/shared/ui/button'

export function NewProjectButton() {
  const t = useTranslations('projects')
  return (
    <Button asChild className="rounded-full">
      <Link href={routes.projects.create()}>
        <Plus aria-hidden strokeWidth={2} className="size-4" />
        {t('new')}
      </Link>
    </Button>
  )
}

export function EditProjectButton({ id }: { id: string }) {
  const t = useTranslations('projects')
  return (
    <Button asChild variant="outline" className={`shrink-0 whitespace-nowrap ${heroButtonClass}`}>
      <Link href={routes.projects.edit(id)}>
        <Pencil aria-hidden className="size-4" />
        {t('edit')}
      </Link>
    </Button>
  )
}
