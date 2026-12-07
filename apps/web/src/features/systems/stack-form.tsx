'use client'

import { useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Plus, Trash2, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { type SyntheticEvent, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { sharedKeys } from '@/shared/lib/query/shared-queries'
import { useSubmit } from '@/shared/lib/use-submit'
import { Button } from '@/shared/ui/button'
import { Alert, Field, Input } from '@/shared/ui/field'
import { FormPage, FormPreview } from '@/shared/ui/form-page'
import { LoadingButton } from '@/shared/ui/motion/loading-button'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { ServerRoleIcon } from '@/shared/ui/server-role-icon'
import { type CategoryOption, TechnologyCombobox } from '@/shared/ui/technology-combobox'
import {
  type ComponentDraft,
  draftFrom,
  emptyComponent,
  emptyServer,
  SERVER_ENVIRONMENTS,
  SERVER_ROLES,
  type ServerDraft,
  stackBody,
  stackErrors,
} from './stack-draft'

const SAVED_FLASH_MS = 600
const NUMBER_INPUT = 'font-mono tabular-nums'
const NUMBER_FIELDS = [
  { field: 'count', label: 'count', max: 999 },
  { field: 'cpuCores', label: 'cpu', max: 1024 },
  { field: 'memoryGb', label: 'memory', max: 65536 },
] as const

/** 045 시스템 서버 구성 고치기: 서버 묶음마다 역할·환경·대수·스펙, 그 위 구성 요소의 정확한 버전 */
export function StackForm({
  stack,
  categories,
  back,
}: {
  stack: Schemas['SystemStackDto']
  categories: CategoryOption[]
  back: string
}) {
  const t = useTranslations('systems.stack.form')
  const ts = useTranslations('systems.stack')
  const router = useRouter()
  const queryClient = useQueryClient()
  const submission = useSubmit()
  const [servers, setServers] = useState<ServerDraft[]>(() =>
    stack.servers.length > 0 ? draftFrom(stack) : [emptyServer('web'), emptyServer('was')],
  )
  const [touched, setTouched] = useState(false)
  const errors = stackErrors(servers)
  const shown = touched ? errors : new Map<string, string>()
  const errorOf = (key: string) => {
    const code = shown.get(key)
    return code ? t(code) : undefined
  }

  const update = (key: string, patch: Partial<ServerDraft>) =>
    setServers((list) => list.map((s) => (s.key === key ? { ...s, ...patch } : s)))
  const updateComponent = (server: ServerDraft, key: string, patch: Partial<ComponentDraft>) =>
    update(server.key, { components: server.components.map((c) => (c.key === key ? { ...c, ...patch } : c)) })

  async function submit(event: SyntheticEvent) {
    event.preventDefault()
    setTouched(true)
    if (errors.size > 0) return
    await submission.run(async () => {
      await unwrap(
        api.PUT('/api/v1/systems/{id}/stack', {
          params: { path: { id: stack.system.id } },
          body: stackBody(servers, stack.version),
        }),
      )
      await queryClient.invalidateQueries({ queryKey: sharedKeys.systems() })
      window.setTimeout(() => {
        router.push(back)
        router.refresh()
      }, SAVED_FLASH_MS)
    })
  }

  const machines = servers.reduce((n, s) => n + (Number.parseInt(s.count, 10) || 0), 0)
  const components = servers.flatMap((s) => s.components.filter((c) => c.technology))

  return (
    <FormPage
      onSubmit={(event) => void submit(event)}
      actions={
        <>
          <Button asChild variant="outline" className="rounded-full">
            <Link href={back}>{t('cancel')}</Link>
          </Button>
          <div className="min-w-36 flex-1 lg:flex-none">
            <LoadingButton
              type="submit"
              state={submission.state}
              successLabel={t('saved')}
              disabled={submission.state !== 'idle'}
            >
              {t('save')}
            </LoadingButton>
          </div>
        </>
      }
      footer={submission.error ? <Alert tone="error">{submission.error}</Alert> : null}
      aside={
        <FormPreview id="stack-summary" title={t('summary')}>
          <p className="mt-3 text-sm font-bold">
            {t('summaryServers', { n: servers.length })} · {t('summaryMachines', { n: machines })} ·{' '}
            {t('summaryComponents', { n: components.length })}
          </p>
          <ul className="mt-3 flex flex-col gap-2 border-t pt-3">
            {servers.map((s) => (
              <li key={s.key} className="flex flex-col gap-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-black text-brand">
                  <ServerRoleIcon role={s.role} className="size-3.5" />
                  {s.name || ts(`role.${s.role}`)}
                  <span className="font-mono font-bold text-muted">×{s.count || 0}</span>
                </span>
                <span className="flex flex-wrap gap-1">
                  {s.components
                    .filter((c) => c.technology)
                    .map((c) => (
                      <span
                        key={c.key}
                        className="rounded-md bg-background px-1.5 py-0.5 font-mono text-[11px]"
                      >
                        {c.technology?.name} {c.version}
                      </span>
                    ))}
                </span>
              </li>
            ))}
          </ul>
        </FormPreview>
      }
    >
      <p className="text-sm text-muted">{t('componentsHint')}</p>
      {servers.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted">
          {t('noServers')}
        </p>
      ) : null}
      {servers.map((server) => (
        <section
          key={server.key}
          aria-label={server.name || ts(`role.${server.role}`)}
          className="m-fade-up flex flex-col gap-4 rounded-2xl border bg-surface p-5 sm:p-6"
        >
          <div className="flex items-start gap-3">
            <span
              aria-hidden
              className="mt-7 grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-brand"
            >
              <ServerRoleIcon role={server.role} className="size-4" />
            </span>
            <div className="grid min-w-0 flex-1 gap-4 sm:grid-cols-[minmax(0,1fr)_8rem_8rem]">
              <Field label={t('serverName')} error={errorOf(`${server.key}/name`)}>
                {(props) => (
                  <Input
                    {...props}
                    maxLength={60}
                    value={server.name}
                    placeholder={t('serverNamePlaceholder')}
                    onChange={(event) => update(server.key, { name: event.target.value })}
                  />
                )}
              </Field>
              <SpringDropdown
                label={t('role')}
                placeholder={t('role')}
                value={server.role}
                options={SERVER_ROLES.map((r) => ({ value: r, label: ts(`role.${r}`) }))}
                onChange={(role) => update(server.key, { role })}
              />
              <SpringDropdown
                label={t('environment')}
                placeholder={t('environment')}
                value={server.environment}
                options={SERVER_ENVIRONMENTS.map((e) => ({ value: e, label: ts(`env.${e}`) }))}
                onChange={(environment) => update(server.key, { environment })}
              />
            </div>
            <button
              type="button"
              aria-label={t('removeServer', { name: server.name || ts(`role.${server.role}`) })}
              onClick={() => setServers((list) => list.filter((s) => s.key !== server.key))}
              className="mt-7 grid size-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-st-rejected/10 hover:text-st-rejected"
            >
              <Trash2 aria-hidden className="size-4" />
            </button>
          </div>

          <div className="grid gap-4 sm:ml-12 sm:grid-cols-3">
            {NUMBER_FIELDS.map(({ field, label, max }) => (
              <Field key={field} label={t(label)}>
                {(props) => (
                  <Input
                    {...props}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={max}
                    value={server[field]}
                    onChange={(event) => update(server.key, { [field]: event.target.value })}
                    className={NUMBER_INPUT}
                  />
                )}
              </Field>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:ml-12">
            <span className="text-sm font-bold">{t('components')}</span>
            {server.components.length === 0 ? (
              <p className="text-xs text-muted">{t('noComponents')}</p>
            ) : null}
            <ul className="flex flex-col gap-2">
              {server.components.map((component) => {
                const techError = errorOf(`${server.key}/${component.key}/technology`)
                const versionError = errorOf(`${server.key}/${component.key}/version`)
                return (
                  <li
                    key={component.key}
                    className="grid items-start gap-2 rounded-xl bg-background p-2 sm:grid-cols-[minmax(0,1.4fr)_8.5rem_minmax(0,1fr)_auto]"
                  >
                    <div className="flex min-w-0 flex-col gap-1">
                      <TechnologyCombobox
                        value={component.technology}
                        categories={categories}
                        disabled={false}
                        label={t('technology')}
                        onChange={(pick) =>
                          updateComponent(server, component.key, {
                            technology: { id: pick.id, name: pick.name },
                          })
                        }
                      />
                      {techError ? <span className="text-xs text-danger">{techError}</span> : null}
                    </div>
                    <div className="flex flex-col gap-1">
                      <Input
                        uiSize="sm"
                        aria-label={t('version')}
                        aria-invalid={Boolean(versionError)}
                        maxLength={40}
                        value={component.version}
                        placeholder={t('versionPlaceholder')}
                        onChange={(event) =>
                          updateComponent(server, component.key, { version: event.target.value })
                        }
                        className="font-mono"
                      />
                      {versionError ? <span className="text-xs text-danger">{versionError}</span> : null}
                    </div>
                    <Input
                      uiSize="sm"
                      aria-label={t('note')}
                      maxLength={100}
                      value={component.note}
                      placeholder={t('notePlaceholder')}
                      onChange={(event) =>
                        updateComponent(server, component.key, { note: event.target.value })
                      }
                    />
                    <button
                      type="button"
                      aria-label={t('removeComponent', {
                        name: component.technology?.name ?? t('technology'),
                      })}
                      onClick={() =>
                        update(server.key, {
                          components: server.components.filter((c) => c.key !== component.key),
                        })
                      }
                      className="grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
                    >
                      <X aria-hidden className="size-4" />
                    </button>
                  </li>
                )
              })}
            </ul>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="self-start"
              onClick={() => update(server.key, { components: [...server.components, emptyComponent()] })}
            >
              <Plus aria-hidden className="size-3.5" />
              {t('addComponent')}
            </Button>
          </div>
        </section>
      ))}
      <Button
        type="button"
        variant="outline"
        className="self-start rounded-full"
        onClick={() => setServers((list) => [...list, emptyServer()])}
      >
        <Plus aria-hidden className="size-4" />
        {t('addServer')}
      </Button>
    </FormPage>
  )
}
