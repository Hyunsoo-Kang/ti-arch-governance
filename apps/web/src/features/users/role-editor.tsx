'use client'

import type { Schemas } from '@tig/api-client'
import { ShieldCheck, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { type RoleGrant, usersApi } from './api'
import { roleLabel } from './role-label'

type Role = RoleGrant['role']
type Area = NonNullable<RoleGrant['architectArea']>
type DivisionCode = NonNullable<RoleGrant['divisionCode']>

const ROLES: readonly Role[] = ['architect', 'common_dev', 'delivery', 'sales', 'auditor', 'admin']
const AREAS: readonly Area[] = ['AA', 'TA', 'DA']
const GLOBAL: readonly Role[] = ['admin', 'auditor']
const SUCCESS_HOLD = 900

function grantedOn(iso: string): string {
  return new Date(iso).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })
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
  const [role, setRole] = useState<Role | undefined>()
  const [area, setArea] = useState<Area | undefined>()
  const [division, setDivision] = useState<DivisionCode | undefined>()
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<string | null>(null)
  const [revoking, setRevoking] = useState<string | null>(null)

  const global = role ? GLOBAL.includes(role) : false
  const ready = Boolean(role) && (role !== 'architect' || Boolean(area)) && (global || Boolean(division))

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

  return (
    <div className="grid gap-6">
      <section aria-labelledby="roles-title" className="rounded-2xl border bg-surface p-6 shadow-card">
        <h2 id="roles-title" className="text-lg font-black text-brand">
          {tu('roles')}
        </h2>
        {user.roles.length === 0 ? (
          <p className="mt-3 rounded-xl bg-sky px-4 py-3 text-sm text-muted">{tu('noRoles')}</p>
        ) : (
          <ul className="mt-4 divide-y rounded-xl border">
            {user.roles.map((assignment) => (
              <li key={assignment.id} className="m-value-roll flex flex-wrap items-center gap-3 px-4 py-3">
                <ShieldCheck aria-hidden className="size-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-foreground">{roleLabel(t, assignment)}</p>
                  <p className="text-xs text-muted">
                    {assignment.division ? null : `${tu('globalScope')} · `}
                    {tu('grantedAt', { date: grantedOn(assignment.grantedAt) })}
                  </p>
                </div>
                {confirming === assignment.id ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-danger">{tu('revokeConfirm')}</span>
                    <Button
                      size="sm"
                      className="bg-danger hover:bg-danger/90"
                      disabled={revoking !== null}
                      onClick={() => void revoke(assignment.id)}
                    >
                      {tu('revokeYes')}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>
                      {tu('cancel')}
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`${roleLabel(t, assignment)} ${tu('revoke')}`}
                    onClick={() => {
                      setError(null)
                      setConfirming(assignment.id)
                    }}
                  >
                    <X aria-hidden className="size-3.5" />
                    {tu('revoke')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}

        <form
          className="mt-6 grid gap-4 border-t pt-6"
          onSubmit={(event) => {
            event.preventDefault()
            void grant()
          }}
        >
          <h3 className="text-sm font-black text-foreground">{tu('grantTitle')}</h3>
          <div className="grid gap-3 md:grid-cols-3 md:items-start">
            <SpringDropdown
              label={tu('role')}
              placeholder={tu('choose')}
              value={role}
              onChange={(value) => {
                setRole(value)
                setError(null)
              }}
              options={ROLES.map((value) => ({ value, label: t(`role.${value}`) }))}
            />
            {role === 'architect' ? (
              <SpringDropdown
                label={tu('area')}
                placeholder={tu('choose')}
                value={area}
                onChange={setArea}
                options={AREAS.map((value) => ({ value, label: t(`area.${value}`) }))}
              />
            ) : null}
            {role && !global ? (
              <SpringDropdown
                label={tu('division')}
                placeholder={tu('choose')}
                value={division}
                onChange={setDivision}
                options={divisions.map((d) => ({ value: d.code, label: d.name }))}
              />
            ) : null}
            {global ? (
              <p className="self-center pt-6 text-sm text-muted md:col-span-2">{tu('globalScope')}</p>
            ) : null}
          </div>
          {error ? <Alert tone="error">{error}</Alert> : null}
          <div className="flex justify-end">
            <LoadingButton
              type="submit"
              width={140}
              state={state}
              successLabel={tu('granted')}
              disabled={!ready}
              className={ready || state !== 'idle' ? undefined : 'opacity-40'}
            >
              {tu('grant')}
            </LoadingButton>
          </div>
        </form>
      </section>
    </div>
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
    <section aria-labelledby="account-title" className="rounded-2xl border bg-surface p-6 shadow-card">
      <h2 id="account-title" className="text-lg font-black text-brand">
        {tu('account')}
      </h2>
      <p className="mt-2 text-sm text-muted">{active ? tu('activeNote') : tu('inactiveNote')}</p>
      {confirming ? (
        <div
          role="alertdialog"
          aria-labelledby="deactivate-note"
          className="mt-4 grid gap-3 rounded-xl bg-danger/5 p-4"
        >
          <p id="deactivate-note" className="text-sm font-bold text-danger">
            {tu('deactivateConfirm')}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              className="bg-danger hover:bg-danger/90"
              disabled={busy}
              onClick={() => void change('inactive')}
            >
              {tu('deactivate')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
              {tu('cancel')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-4">
          {active ? (
            <Button variant="outline" className="text-danger" onClick={() => setConfirming(true)}>
              {tu('deactivate')}
            </Button>
          ) : (
            <Button disabled={busy} onClick={() => void change('active')}>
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
    </section>
  )
}
