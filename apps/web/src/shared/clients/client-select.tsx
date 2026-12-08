'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { CreateClientDialog } from './client-dialogs'
import { clientQueries } from './queries'

type DivisionCode = Schemas['DivisionCode']
export type ClientRef = { id: string; name: string } | null

const NONE = '__none__'

/**
 * 프로젝트·시스템의 고객사 고르기(053). 부문을 먼저 골라야 그 부문의 사용 중인 고객사가 나온다.
 * 지금 값이 사용 중지된 고객사여도 목록에 남겨 그대로 저장할 수 있게 한다. 관리 권한이 있으면 그 자리에서 추가한다
 */
export function ClientSelect({
  division,
  value,
  onChange,
  canCreate,
  size,
}: {
  division: DivisionCode | undefined
  value: ClientRef
  onChange: (client: ClientRef) => void
  canCreate: boolean
  size?: 'md' | 'sm'
}) {
  const t = useTranslations('clients')
  const usable = division && division !== 'COMMON' ? division : undefined
  const clients = useQuery({ ...clientQueries.list(usable), enabled: Boolean(usable) })
  const options = [
    { value: NONE, label: t('none') },
    ...(value && !(clients.data ?? []).some((c) => c.id === value.id)
      ? [{ value: value.id, label: value.name }]
      : []),
    ...(clients.data ?? []).map((c) => ({ value: c.id, label: c.name })),
  ]
  return (
    <div className="grid gap-1.5">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <SpringDropdown
            {...(size ? { size } : {})}
            label={t('label')}
            placeholder={usable ? t('none') : t('pickDivisionFirst')}
            disabled={!usable}
            value={value?.id ?? NONE}
            options={options}
            onChange={(id) =>
              onChange(
                id === NONE
                  ? null
                  : (clients.data?.find((c) => c.id === id) ?? (value?.id === id ? value : null)),
              )
            }
          />
        </div>
        {canCreate && usable ? (
          <CreateClientDialog
            compact
            divisions={[]}
            division={usable}
            onCreated={(client) => onChange({ id: client.id, name: client.name })}
          />
        ) : null}
      </div>
      <p className="text-xs text-muted">{t('hint')}</p>
    </div>
  )
}
