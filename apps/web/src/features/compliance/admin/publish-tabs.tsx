'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { Alert } from '@/shared/ui/field'
import {
  ItemsEditor,
  itemsDraftOf,
  itemsInput,
  itemsSignature,
  itemsValid,
  ThresholdGauge,
} from './template-items'
import {
  PublishBar,
  StagesEditor,
  stagesDraftOf,
  stagesInput,
  stagesSignature,
  stagesValid,
} from './template-stages'
import { usePublish } from './use-publish'

type Template = Schemas['TemplateDto']

export function ItemsTab({ template, onPublished }: { template: Template; onPublished: () => void }) {
  const t = useTranslations('compliance.admin.publish')
  const [items, setItems] = useState(() => itemsDraftOf(template.version))
  const [threshold, setThreshold] = useState(template.version.passThreshold)
  const base = itemsSignature(itemsDraftOf(template.version))
  const dirty = itemsSignature(items) !== base || threshold !== template.version.passThreshold
  const valid = itemsValid(items)
  const next = template.version.versionNo + 1
  const { state, error, publish } = usePublish(
    () =>
      unwrap(
        api.POST('/api/v1/compliance/templates/{id}/versions', {
          params: { path: { id: template.id } },
          body: { items: itemsInput(items), passThreshold: threshold },
        }),
      ),
    onPublished,
  )

  return (
    <div className="flex flex-col gap-5">
      <ThresholdGauge value={threshold} disabled={false} onChange={setThreshold} />
      <ItemsEditor items={items} disabled={false} onChange={setItems} />
      {error ? <Alert tone="error">{error}</Alert> : null}
      <PublishBar
        dirty={dirty}
        state={state}
        disabled={!dirty || !valid || state !== 'idle'}
        label={t('as', { n: next })}
        successLabel={t('publishing')}
        message={
          state === 'success'
            ? t('published', { n: next })
            : dirty
              ? valid
                ? t('unpublished')
                : t('invalid')
              : t('upToDate')
        }
        onPublish={() => void publish()}
      />
    </div>
  )
}

export function LineTab({ template, onPublished }: { template: Template; onPublished: () => void }) {
  const t = useTranslations('compliance.admin.publish')
  const [stages, setStages] = useState(() => stagesDraftOf(template.approvalLine))
  const dirty = stagesSignature(stages) !== stagesSignature(stagesDraftOf(template.approvalLine))
  const valid = stagesValid(stages)
  const next = template.approvalLine.versionNo + 1
  const { state, error, publish } = usePublish(
    () =>
      unwrap(
        api.POST('/api/v1/compliance/templates/{id}/approval-line', {
          params: { path: { id: template.id } },
          body: { stages: stagesInput(stages) },
        }),
      ),
    onPublished,
  )

  return (
    <div className="flex flex-col gap-5">
      <StagesEditor stages={stages} disabled={false} onChange={setStages} />
      {error ? <Alert tone="error">{error}</Alert> : null}
      <PublishBar
        dirty={dirty}
        state={state}
        disabled={!dirty || !valid || state !== 'idle'}
        label={t('as', { n: next })}
        successLabel={t('publishing')}
        message={state === 'success' ? t('published', { n: next }) : dirty ? t('unpublished') : t('upToDate')}
        onPublish={() => void publish()}
      />
    </div>
  )
}
