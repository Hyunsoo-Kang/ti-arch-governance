'use client'

import { TERM_LABEL_MAX, TERM_CODE_MAX } from '@tig/rules'
import { Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { MorphPanel } from '@/shared/ui/motion/morph-panel'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { SpringyInput } from '@/shared/ui/motion/springy-input'

const SUCCESS_HOLD = 900
const CODE = /^[a-z][a-z0-9-]{1,39}$/

export function AddTerm({
  parents,
  onAdded,
  onError,
}: {
  parents: { id: string; label: string }[]
  onAdded: () => Promise<unknown>
  onError: (cause: unknown) => void
}) {
  const t = useTranslations('taxonomy')
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState('')
  const [label, setLabel] = useState('')
  const [parent, setParent] = useState('none')
  const [state, setState] = useState<LoadingState>('idle')
  const ready = CODE.test(code.trim()) && label.trim().length > 0

  async function add() {
    setState('loading')
    try {
      await unwrap(
        api.POST('/api/v1/taxonomy/terms', {
          body: {
            code: code.trim(),
            label: label.trim(),
            ...(parent !== 'none' ? { parentId: parent } : {}),
          },
        }),
      )
      setState('success')
      await onAdded()
      window.setTimeout(() => {
        setOpen(false)
        setState('idle')
        setCode('')
        setLabel('')
      }, SUCCESS_HOLD)
    } catch (cause) {
      setState('idle')
      onError(cause)
    }
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={cn(
          'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-action px-4 text-sm font-bold text-white transition-[background-color,opacity] hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none',
          open && 'opacity-0',
        )}
      >
        <Plus aria-hidden className="size-4" />
        {t('add')}
      </button>
      <MorphPanel
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={buttonRef}
        width={360}
        label={t('newTitle')}
      >
        <form
          className="grid gap-3 p-5"
          onSubmit={(event) => {
            event.preventDefault()
            if (ready) void add()
          }}
        >
          <p className="text-sm font-black text-foreground">{t('newTitle')}</p>
          <SpringDropdown
            size="sm"
            label={t('parent')}
            placeholder=""
            value={parent}
            options={[
              { value: 'none', label: t('parentNone') },
              ...parents.map((p) => ({ value: p.id, label: p.label })),
            ]}
            onChange={setParent}
          />
          <SpringyInput
            size="sm"
            label={t('label')}
            value={label}
            maxLength={TERM_LABEL_MAX}
            autoComplete="off"
            onChange={(event) => setLabel(event.target.value)}
          />
          <SpringyInput
            size="sm"
            label={t('code')}
            value={code}
            maxLength={TERM_CODE_MAX}
            autoComplete="off"
            hint={t('codeHint')}
            onChange={(event) => setCode(event.target.value.toLowerCase())}
          />
          <LoadingButton
            type="submit"
            state={state}
            successLabel={t('added')}
            disabled={!ready}
            className={cn(
              '[&>button]:h-9 [&>button]:text-sm',
              ready || state !== 'idle' ? undefined : 'opacity-40',
            )}
          >
            {t('add')}
          </LoadingButton>
        </form>
      </MorphPanel>
    </>
  )
}
