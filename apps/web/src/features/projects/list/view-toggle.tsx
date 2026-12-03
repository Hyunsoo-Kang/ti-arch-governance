import { LayoutList, type LucideIcon, Table2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { PROJECT_VIEWS, type ProjectView } from '../project-filters'

const VIEW_ICON: Record<ProjectView, LucideIcon> = { rows: LayoutList, table: Table2 }

export function ViewToggle({
  value,
  onChange,
}: {
  value: ProjectView
  onChange: (view: ProjectView) => void
}) {
  const t = useTranslations('projects.view')
  return (
    <div role="radiogroup" aria-label={t('label')} className="flex shrink-0 rounded-full bg-surface p-0.5">
      {PROJECT_VIEWS.map((view) => {
        const Icon = VIEW_ICON[view]
        return (
          <button
            key={view}
            type="button"
            role="radio"
            aria-checked={value === view}
            aria-label={t(view)}
            title={t(view)}
            onClick={() => onChange(view)}
            className={cn(
              'grid size-8 place-items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
              value === view ? 'bg-background text-primary shadow-sm' : 'text-muted hover:text-foreground',
            )}
          >
            <Icon aria-hidden className="size-4" />
          </button>
        )
      })}
    </div>
  )
}
