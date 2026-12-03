import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { routes } from '@/shared/lib/routes'
import { AreaTag, type Fact, FactStrip as FactList } from '@/shared/ui/record'

export function FactStrip({
  area,
  scope,
  project,
  decidedAt,
  owner,
  versions,
}: {
  area: string
  scope: string
  project: { id: string; code: string; name: string } | null
  decidedAt: string | null
  owner: ReactNode
  versions: ReactNode
}) {
  const t = useTranslations('adrs.detail')
  const rows: Fact[] = [
    {
      key: 'area',
      label: t('area'),
      value: <AreaTag area={area} />,
    },
    { key: 'scope', label: t('scope'), value: scope },
    ...(project
      ? [
          {
            key: 'project',
            label: t('project'),
            value: (
              <Link
                href={routes.projects.detail(project.id)}
                className="inline-flex items-center gap-1.5 hover:text-primary"
              >
                <span className="font-mono text-xs font-bold text-muted">{project.code}</span>
                {project.name}
              </Link>
            ),
          },
        ]
      : []),
    {
      key: 'decidedAt',
      label: t('decidedAt'),
      value: decidedAt ?? <span className="text-muted">{t('undecided')}</span>,
    },
    { key: 'owner', label: t('owner'), value: owner },
    { key: 'version', label: t('version'), value: versions },
  ]
  return <FactList rows={rows} />
}
