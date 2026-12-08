'use client'

import { useTranslations } from 'next-intl'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { CatalogTable } from '../catalog/catalog-table'
import { MergeDialog } from '../catalog/merge-dialog'
import { taxonomyKeys, taxonomyQueries } from '../queries'
import { CreateSystemDialog, type DivisionOption, EditSystemDialog } from './system-dialogs'

export function SystemTable({ divisions }: { divisions: DivisionOption[] }) {
  const t = useTranslations('taxonomy.system')
  return (
    <CatalogTable
      ns="taxonomy.system"
      fitKey="systems"
      page={taxonomyQueries.systemPage}
      invalidateKey={taxonomyKeys.systems()}
      detailHeader={t('columns.division')}
      detail={(system) =>
        system.client ? `${system.division.name} · ${system.client.name}` : system.division.name
      }
      actionsClassName="w-60"
      create={(refresh) => <CreateSystemDialog divisions={divisions} onDone={refresh} />}
      actions={(system, refresh) => (
        <>
          <EditSystemDialog system={system} divisions={divisions} onDone={refresh} />
          <MergeDialog
            ns="taxonomy.system"
            entry={system}
            search={taxonomyQueries.systemSearch}
            detail={(r) => r.division.name}
            merge={(intoId) =>
              unwrap(
                api.POST('/api/v1/systems/{id}/merge', {
                  params: { path: { id: system.id } },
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
