'use client'

import type { Schemas } from '@tig/api-client'
import { Power } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { usersApi } from '../api'
import { UserCard } from './user-card'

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
    <UserCard title={tu('account')}>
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
    </UserCard>
  )
}
