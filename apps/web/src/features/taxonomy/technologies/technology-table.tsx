'use client'

import { useTranslations } from 'next-intl'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { type CategoryOption, categoryPath } from '@/shared/ui/category-picker'
import { CatalogTable } from '../catalog/catalog-table'
import { MergeDialog } from '../catalog/merge-dialog'
import { taxonomyKeys, taxonomyQueries } from '../queries'
import { CreateTechnologyDialog, EditTechnologyDialog } from './technology-dialogs'
import { RelationsDialog } from './relations-dialog'

const MERGE_LIMIT = 8

export function TechnologyTable({ categories }: { categories: CategoryOption[] }) {
  const t = useTranslations('taxonomy.technology')
  return (
    <CatalogTable
      ns="taxonomy.technology"
      fitKey="technologies"
      page={taxonomyQueries.technologyPage}
      invalidateKey={taxonomyKeys.technologies()}
      detailHeader={t('columns.category')}
      detail={(tech) => categoryPath(categories, tech.defaultCategory.id) || tech.defaultCategory.label}
      actionsClassName="w-[23rem]"
      create={(refresh) => <CreateTechnologyDialog categories={categories} onDone={refresh} />}
      actions={(tech, refresh) => (
        <>
          <EditTechnologyDialog tech={tech} categories={categories} onDone={refresh} />
          <RelationsDialog tech={tech} onDone={refresh} />
          <MergeDialog
            ns="taxonomy.technology"
            entry={tech}
            triggerClassName="shrink-0 whitespace-nowrap"
            search={(term) => taxonomyQueries.technologySearch('merge', term, MERGE_LIMIT)}
            detail={(r) => r.defaultCategory.label}
            merge={(intoId) =>
              unwrap(
                api.POST('/api/v1/technologies/{id}/merge', {
                  params: { path: { id: tech.id } },
                  body: { intoId },
                }),
              )
            }
            onDone={refresh}
          />
        </>
      )}
    />
  )
}
