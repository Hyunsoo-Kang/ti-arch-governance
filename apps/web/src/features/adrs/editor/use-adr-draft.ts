'use client'

import { useCallback, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { useAutosave } from '@/shared/review/use-autosave'
import { bodyOf, type Draft, draftOf, isSavable, newOptionNumbers, type Version } from './draft'

export function useAdrDraft(initial: Version) {
  const problem = useProblemMessage()
  const [version, setVersion] = useState(initial)
  const [draft, setDraft] = useState<Draft>(() => draftOf(initial))
  const [conflict, setConflict] = useState<Version | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [actionError, setActionError] = useState<string | null>(null)
  const etag = useRef(initial.etag)
  const { code, versionNo } = initial
  const editable = version.permissions.edit

  const patch = useCallback(
    async (value: Draft, ifMatch = etag.current) => {
      const next = await unwrap(
        api.PATCH('/api/v1/adrs/{code}/versions/{versionNo}', {
          params: { path: { code, versionNo }, header: { 'If-Match': ifMatch } },
          body: bodyOf(value),
        }),
      )
      etag.current = next.etag
      setVersion(next)
      setFieldErrors({})
      const numbering = newOptionNumbers(value, next)
      if (numbering.size > 0)
        setDraft((d) => ({
          ...d,
          options: d.options.map((o) => (numbering.has(o.key) ? { ...o, no: numbering.get(o.key) } : o)),
        }))
      return next
    },
    [code, versionNo],
  )

  const save = useCallback(
    async (value: Draft) => {
      try {
        await patch(value)
      } catch (error) {
        if (error instanceof ApiError && error.code === 'conflict') {
          setConflict(
            await unwrap(
              api.GET('/api/v1/adrs/{code}/versions/{versionNo}', { params: { path: { code, versionNo } } }),
            ),
          )
        } else if (error instanceof ApiError && error.code === 'validation') {
          setFieldErrors(
            Object.fromEntries((error.problem?.errors ?? []).map((e) => [e.field, e.message] as const)),
          )
        } else if (error instanceof ApiError && error.code === 'decision-locked') {
          setActionError(problem(error))
        }
        throw error
      }
    },
    [patch],
  )

  const beacon = useCallback(
    (value: Draft) => {
      void fetch(`/api/v1/adrs/${code}/versions/${versionNo}`, {
        method: 'PATCH',
        keepalive: true,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'If-Match': etag.current },
        body: JSON.stringify(bodyOf(value)),
      })
    },
    [code, versionNo],
  )

  const { state, flush, markSaved } = useAutosave({
    value: draft,
    save,
    onBeforeUnload: beacon,
    enabled: editable && isSavable(draft),
  })

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))

  function takeLatest() {
    if (!conflict) return
    etag.current = conflict.etag
    const latest = draftOf(conflict)
    setVersion(conflict)
    setDraft(latest)
    markSaved(latest)
    setConflict(null)
  }

  function keepMine() {
    if (!conflict) return
    const mine = draft
    setConflict(null)
    void patch(mine, conflict.etag).then(() => markSaved(mine))
  }

  return {
    version,
    draft,
    setDraft,
    set,
    editable,
    conflict,
    fieldErrors,
    actionError,
    setActionError,
    saveState: state,
    flush,
    takeLatest,
    keepMine,
  }
}
