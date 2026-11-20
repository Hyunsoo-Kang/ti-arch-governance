'use client'

import type { Schemas } from '@tig/api-client'
import { Check, Plus, Power, ShieldOff, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { type ReactNode, useState } from 'react'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { type RoleGrant, usersApi } from './api'
import { GLOBAL_ROLES, ROLE_META, ROLE_ORDER, type RoleKey } from './role-meta'

type Area = NonNullable<RoleGrant['architectArea']>
type DivisionCode = NonNullable<RoleGrant['divisionCode']>

const AREAS: readonly Area[] = ['AA', 'TA', 'DA']
const SUCCESS_HOLD = 900

function grantedOn(iso: string): string {
  return new Date(iso).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })
}

function Card({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  const id = title.replace(/\s/g, '-')
  return (
    <section aria-labelledby={id} className="rounded-3xl border bg-surface/70 p-6 shadow-card backdrop-blur">
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="text-base font-black text-brand">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

function Step({ index, label, children }: { index: number; label: string; children: ReactNode }) {
  return (
    <fieldset className="m-value-roll grid gap-3">
      <legend className="flex items-center gap-2 text-sm font-bold text-foreground">
        <span className="grid size-5 place-items-center rounded-full bg-action text-[11px] font-black text-white">
          {index}
        </span>
        {label}
      </legend>
      {children}
    </fieldset>
  )
}

function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        'h-10 rounded-full border px-4 text-sm font-bold transition-all focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
        selected
          ? 'border-transparent bg-action text-white shadow-card'
          : 'bg-background text-muted hover:border-muted hover:text-foreground',
      )}
    >
      {children}
    </button>
  )
}

export function RoleEditor({
  user,
  divisions,
}: {
  user: Schemas['UserDetailDto']
  divisions: Schemas['DivisionDto'][]
}) {
  const t = useTranslations()
  const tu = useTranslations('users')
  const router = useRouter()
  const message = useProblemMessage()
  const [role, setRole] = useState<RoleKey | undefined>()
  const [area, setArea] = useState<Area | undefined>()
  const [division, setDivision] = useState<DivisionCode | undefined>()
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<string | null>(null)
  const [revoking, setRevoking] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const global = role ? GLOBAL_ROLES.includes(role) : false
  const ready = Boolean(role) && (role !== 'architect' || Boolean(area)) && (global || Boolean(division))
  const divisionName = divisions.find((d) => d.code === division)?.name
  const summary = role
    ? [t(`role.${role}`), role === 'architect' ? area : null, global ? tu('globalScope') : divisionName]
        .filter(Boolean)
        .join(' · ')
    : null

  function closePanel() {
    setAdding(false)
    setRole(undefined)
    setArea(undefined)
    setDivision(undefined)
    setError(null)
  }

  function chooseRole(next: RoleKey) {
    setRole(next)
    setError(null)
    if (next !== 'architect') setArea(undefined)
    if (GLOBAL_ROLES.includes(next)) setDivision(undefined)
  }

  async function grant() {
    if (!role || !ready) return
    setError(null)
    setState('loading')
    try {
      await usersApi.grant(user.id, {
        role,
        ...(role === 'architect' && area ? { architectArea: area } : {}),
        ...(!global && division ? { divisionCode: division } : {}),
      })
      setState('success')
      window.setTimeout(() => {
        setState('idle')
        setRole(undefined)
        setArea(undefined)
        setDivision(undefined)
        setAdding(false)
        router.refresh()
      }, SUCCESS_HOLD)
    } catch (cause) {
      setState('idle')
      setError(message(cause))
    }
  }

  async function revoke(assignmentId: string) {
    setError(null)
    setRevoking(assignmentId)
    try {
      await usersApi.revoke(user.id, assignmentId)
      setConfirming(null)
      router.refresh()
    } catch (cause) {
      setError(message(cause))
    } finally {
      setRevoking(null)
    }
  }

  const panelOpen = adding || user.roles.length === 0

  return (
    <Card
      title={tu('roles')}
      aside={
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-black text-link tabular-nums">
            {user.roles.length}
          </span>
          {panelOpen ? null : (
            <Button size="sm" className="rounded-full" onClick={() => setAdding(true)}>
              <Plus aria-hidden className="size-4" />
              {tu('addRole')}
            </Button>
          )}
        </div>
      }
    >
      {user.roles.length === 0 ? (
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-st-needs/8 px-4 py-3">
          <ShieldOff aria-hidden className="size-4 shrink-0 text-st-needs" />
          <p className="text-sm text-muted">{tu('noRoles')}</p>
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {user.roles.map((assignment) => {
            const key = assignment.role
            const { icon: Icon, tile } = ROLE_META[key]
            const label = [t(`role.${key}`), assignment.architectArea, assignment.division?.name]
              .filter(Boolean)
              .join(' · ')
            const asking = confirming === assignment.id
            return (
              <li
                key={assignment.id}
                className={cn(
                  'm-value-roll relative flex items-center gap-3 rounded-2xl border bg-background p-3.5 transition-shadow hover:shadow-card',
                  asking && 'border-danger/40',
                )}
              >
                <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', tile)}>
                  <Icon aria-hidden className="size-[18px]" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-black text-foreground">{label}</p>
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {assignment.division ? null : `${tu('globalScope')} · `}
                    {tu('grantedAt', { date: grantedOn(assignment.grantedAt) })}
                  </p>
                </div>
                {asking ? (
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      size="sm"
                      className="rounded-full bg-danger hover:bg-danger/90"
                      disabled={revoking !== null}
                      onClick={() => void revoke(assignment.id)}
                    >
                      {tu('revokeYes')}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="rounded-full"
                      onClick={() => setConfirming(null)}
                    >
                      {tu('cancel')}
                    </Button>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-label={`${label} ${tu('revoke')}`}
                    title={tu('revoke')}
                    onClick={() => {
                      setError(null)
                      setConfirming(assignment.id)
                    }}
                    className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-danger/10 hover:text-danger focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                  >
                    <X aria-hidden className="size-4" />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {error && !panelOpen ? (
        <div className="mt-4">
          <Alert tone="error">{error}</Alert>
        </div>
      ) : null}

      {panelOpen ? (
        <form
          className="m-value-roll mt-6 grid gap-5 border-t pt-5"
          onSubmit={(event) => {
            event.preventDefault()
            void grant()
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-black text-foreground">{tu('grantTitle')}</h3>
            {user.roles.length > 0 ? (
              <Button type="button" size="sm" variant="ghost" className="rounded-full" onClick={closePanel}>
                {tu('cancel')}
              </Button>
            ) : null}
          </div>

          <Step index={1} label={tu('role')}>
            <div
              role="radiogroup"
              aria-label={tu('role')}
              className="grid gap-2.5 sm:grid-cols-2 2xl:grid-cols-3"
            >
              {ROLE_ORDER.map((key) => {
                const { icon: Icon, tile } = ROLE_META[key]
                const selected = role === key
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => chooseRole(key)}
                    className={cn(
                      'relative flex items-center gap-3 rounded-2xl border bg-background p-3 text-left transition-all focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                      selected
                        ? 'border-primary shadow-[0_0_0_3px_rgb(30_100_220/0.15)]'
                        : 'hover:-translate-y-0.5 hover:border-muted hover:shadow-card',
                    )}
                  >
                    <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', tile)}>
                      <Icon aria-hidden className="size-[18px]" />
                    </span>
                    <span className="min-w-0 pr-5">
                      <span className="block text-sm font-black text-foreground">{t(`role.${key}`)}</span>
                      <span className="mt-0.5 block text-xs leading-snug text-muted">
                        {tu(`roleDesc.${key}`)}
                      </span>
                    </span>
                    {selected ? (
                      <span className="m-check-pop absolute top-2.5 right-2.5 grid size-5 place-items-center rounded-full bg-primary text-white">
                        <Check aria-hidden className="size-3" strokeWidth={3} />
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          </Step>

          {role === 'architect' ? (
            <Step index={2} label={tu('area')}>
              <div role="radiogroup" aria-label={tu('area')} className="flex flex-wrap gap-2">
                {AREAS.map((value) => (
                  <Chip key={value} selected={area === value} onClick={() => setArea(value)}>
                    {t(`area.${value}`)}
                  </Chip>
                ))}
              </div>
            </Step>
          ) : null}

          {role && !global ? (
            <Step index={role === 'architect' ? 3 : 2} label={tu('division')}>
              <div role="radiogroup" aria-label={tu('division')} className="flex flex-wrap gap-2">
                {divisions.map((d) => (
                  <Chip key={d.code} selected={division === d.code} onClick={() => setDivision(d.code)}>
                    {d.name}
                  </Chip>
                ))}
              </div>
            </Step>
          ) : null}

          {error ? <Alert tone="error">{error}</Alert> : null}

          <div className="flex flex-col gap-3 rounded-2xl border bg-background p-3 pl-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">
              {summary ? (
                <>
                  <strong className="font-black text-foreground">{summary}</strong> {tu('summarySuffix')}
                </>
              ) : (
                tu('summaryEmpty')
              )}
            </p>
            <LoadingButton
              type="submit"
              width={132}
              state={state}
              successLabel={tu('granted')}
              disabled={!ready}
              className={ready || state !== 'idle' ? undefined : 'opacity-40'}
            >
              {tu('grant')}
            </LoadingButton>
          </div>
        </form>
      ) : null}
    </Card>
  )
}

export function AccountStatus({ user }: { user: Schemas['UserDetailDto'] }) {
  const tu = useTranslations('users')
  const router = useRouter()
  const message = useProblemMessage()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const active = user.status === 'active'

  async function change(status: 'active' | 'inactive') {
    setBusy(true)
    setError(null)
    try {
      await usersApi.setStatus(user.id, status)
      setConfirming(false)
      router.refresh()
    } catch (cause) {
      setError(message(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title={tu('account')}>
      <div className="mt-4 flex items-start gap-3 rounded-2xl bg-background p-4">
        <span
          className={cn(
            'mt-1 size-2.5 shrink-0 rounded-full',
            active ? 'bg-st-accepted shadow-[0_0_0_4px_rgb(16_185_129/0.15)]' : 'bg-st-deprecated',
          )}
        />
        <div>
          <p className="text-sm font-black text-foreground">{tu(`status.${user.status}`)}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            {active ? tu('activeNote') : tu('inactiveNote')}
          </p>
        </div>
      </div>
      {confirming ? (
        <div
          role="alertdialog"
          aria-labelledby="deactivate-note"
          className="m-value-roll mt-3 grid gap-3 rounded-2xl border border-danger/30 bg-danger/5 p-4"
        >
          <p id="deactivate-note" className="text-sm font-bold text-danger">
            {tu('deactivateConfirm')}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              className="rounded-full bg-danger hover:bg-danger/90"
              disabled={busy}
              onClick={() => void change('inactive')}
            >
              {tu('deactivate')}
            </Button>
            <Button size="sm" variant="ghost" className="rounded-full" onClick={() => setConfirming(false)}>
              {tu('cancel')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-3">
          {active ? (
            <Button
              variant="outline"
              className="w-full rounded-full border-danger/30 text-danger hover:bg-danger/5"
              onClick={() => setConfirming(true)}
            >
              <Power aria-hidden className="size-4" />
              {tu('deactivate')}
            </Button>
          ) : (
            <Button className="w-full rounded-full" disabled={busy} onClick={() => void change('active')}>
              <Power aria-hidden className="size-4" />
              {tu('activate')}
            </Button>
          )}
        </div>
      )}
      {error ? (
        <div className="mt-3">
          <Alert tone="error">{error}</Alert>
        </div>
      ) : null}
    </Card>
  )
}

export function ProfileCard({
  rows,
  title,
}: {
  title: string
  rows: { icon: ReactNode; label: string; value: string }[]
}) {
  return (
    <Card title={title}>
      <ul className="mt-4 grid gap-1">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center gap-3 rounded-xl px-1 py-2">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-link">
              {row.icon}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-muted">{row.label}</p>
              <p className="truncate text-sm font-bold text-foreground" title={row.value}>
                {row.value}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}
