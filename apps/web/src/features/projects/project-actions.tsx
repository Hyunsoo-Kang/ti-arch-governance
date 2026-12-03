'use client'

import type { Schemas } from '@tig/api-client'
import { Pencil, Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { Button } from '@/shared/ui/button'
import { ProjectForm, type ProjectDivisionOption } from './form/project-form'

export function NewProjectButton({ divisions }: { divisions: ProjectDivisionOption[] }) {
  const t = useTranslations('projects')
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button className="rounded-full" onClick={() => setOpen(true)}>
        <Plus aria-hidden strokeWidth={2} className="size-4" />
        {t('new')}
      </Button>
      {open ? <ProjectForm open={open} onOpenChange={setOpen} divisions={divisions} /> : null}
    </>
  )
}

export function EditProjectButton({
  project,
  divisions,
}: {
  project: Schemas['ProjectDto']
  divisions: ProjectDivisionOption[]
}) {
  const t = useTranslations('projects')
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        variant="outline"
        className="shrink-0 rounded-full whitespace-nowrap"
        onClick={() => setOpen(true)}
      >
        <Pencil aria-hidden className="size-4" />
        {t('edit')}
      </Button>
      {open ? (
        <ProjectForm open={open} onOpenChange={setOpen} divisions={divisions} project={project} />
      ) : null}
    </>
  )
}
