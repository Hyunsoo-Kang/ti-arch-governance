'use client'

import type { Schemas } from '@tig/api-client'
import { useCallback, useMemo, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useAutosave } from '@/shared/review/use-autosave'
import type { Item } from './answer-rules'

export type Version = Schemas['AssessmentVersionDto']
type TechnologyChange = Schemas['TechnologyChangeDto']
type Kind = 'self-check' | 'judgment'
type I = Schemas['SelfItemInputDto'] | Schemas['JudgmentItemInputDto']

/**
 * 규칙에 어긋난 항목은 보내지 않는다(서버는 한 항목이라도 어긋나면 저장 전체를 거절한다).
 * 바뀐 항목 키만 보내 다른 항목을 덮어쓰지 않는다.
 */
export function useAssessmentEditor<D>({
  initial,
  kind,
  enabled,
  draftOfItem,
  toInput,
  problemOf,
}: {
  initial: Version
  kind: Kind
  enabled: boolean
  draftOfItem: (item: Item) => D
  toInput: (item: Item, draft: D) => I | null
  problemOf: (item: Item, draft: D) => string | null
}) {
  const [version, setVersion] = useState(initial)
  const [drafts, setDrafts] = useState<Record<string, D>>(() => draftsOf(initial, draftOfItem))
  const [conflict, setConflict] = useState<Version | null>(null)
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({})
  const [lockedBy, setLockedBy] = useState<ApiError | null>(null)
  const etag = useRef(initial.etag)
  const current = useRef(initial)
  const { code, versionNo } = initial
  const path = useMemo(() => ({ code, versionNo }), [code, versionNo])

  const adopt = useCallback((next: Version) => {
    etag.current = next.etag
    current.current = next
    setVersion(next)
  }, [])

  const sendable = useMemo(() => {
    const out: Record<string, I> = {}
    for (const item of version.items) {
      const d = drafts[item.key]
      if (d === undefined || problemOf(item, d)) continue
      const input = toInput(item, d)
      if (input) out[item.key] = input
    }
    return out
  }, [drafts, problemOf, toInput, version.items])

  const changedAgainst = useCallback(
    (value: Record<string, I>, base: Version): I[] =>
      base.items.flatMap((item) => {
        const mine = value[item.key]
        if (!mine) return []
        const theirs = toInput(item, draftOfItem(item))
        return JSON.stringify(mine) === JSON.stringify(theirs) ? [] : [mine]
      }),
    [draftOfItem, toInput],
  )

  const send = useCallback(
    async (body: { items?: I[]; technologies?: TechnologyChange }, ifMatch: string) => {
      const next =
        kind === 'self-check'
          ? await unwrap(
              api.PATCH('/api/v1/compliance/assessments/{code}/versions/{versionNo}/self-check', {
                params: { path, header: { 'If-Match': ifMatch } },
                body: body as Schemas['SaveSelfCheckDto'],
              }),
            )
          : await unwrap(
              api.PATCH('/api/v1/compliance/assessments/{code}/versions/{versionNo}/judgment', {
                params: { path, header: { 'If-Match': ifMatch } },
                body,
              }),
            )
      adopt(next)
      setServerErrors({})
      return next
    },
    [adopt, kind, path],
  )

  const reload = useCallback(
    () => unwrap(api.GET('/api/v1/compliance/assessments/{code}/versions/{versionNo}', { params: { path } })),
    [path],
  )

  /** 충돌 → 최신과 비교, 잠김 → 최신을 읽기 전용으로, 검증 → 항목 옆 메시지 */
  const onFailure = useCallback(
    async (error: unknown) => {
      if (!(error instanceof ApiError)) return
      if (error.code === 'conflict') setConflict(await reload())
      else if (
        error.code === 'self-check-locked' ||
        error.code === 'self-check-pending' ||
        error.code === 'forbidden'
      ) {
        setLockedBy(error)
        adopt(await reload())
      } else if (error.code === 'validation') {
        const items = (error.problem?.['items'] ?? []) as { key: string; message: string }[]
        const byKey: Record<string, string> = {}
        for (const i of items) byKey[i.key] ??= i.message
        for (const e of error.problem?.errors ?? []) {
          const key = /^items\.([KB]-\d+)\./.exec(e.field)?.[1]
          if (key) byKey[key] ??= e.message
        }
        setServerErrors(byKey)
      }
    },
    [adopt, reload],
  )

  const save = useCallback(
    async (value: Record<string, I>) => {
      const items = changedAgainst(value, current.current)
      if (items.length === 0) return
      try {
        await send({ items }, etag.current)
      } catch (error) {
        await onFailure(error)
        throw error
      }
    },
    [changedAgainst, onFailure, send],
  )

  const beacon = useCallback(
    (value: Record<string, I>) => {
      const items = changedAgainst(value, current.current)
      if (items.length === 0) return
      void fetch(`/api/v1/compliance/assessments/${code}/versions/${versionNo}/${kind}`, {
        method: 'PATCH',
        keepalive: true,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'If-Match': etag.current },
        body: JSON.stringify({ items }),
      })
    },
    [changedAgainst, code, kind, versionNo],
  )

  const { state, flush, markSaved } = useAutosave({ value: sendable, save, onBeforeUnload: beacon, enabled })

  /** 서버가 B-n을 다시 계산해 돌려준다 */
  const changeTechnologies = useCallback(
    async (technologies: TechnologyChange) => {
      // 저장이 실패한 채로 기술 목록을 바꾸면 서버가 옛 답으로 다시 계산한다
      if (!(await flush())) return
      try {
        const next = await send({ technologies }, etag.current)
        setDrafts((d) => {
          const out: Record<string, D> = {}
          for (const item of next.items) out[item.key] = d[item.key] ?? draftOfItem(item)
          return out
        })
      } catch (error) {
        await onFailure(error)
        throw error
      }
    },
    [draftOfItem, flush, onFailure, send],
  )

  const setItem = useCallback(
    (key: string, patch: Partial<D>) =>
      setDrafts((d) => {
        const before = d[key]
        return before === undefined ? d : { ...d, [key]: { ...before, ...patch } }
      }),
    [],
  )

  const pendingKeys = version.items
    .filter((item) => {
      const d = drafts[item.key]
      return (
        d !== undefined &&
        problemOf(item, d) !== null &&
        JSON.stringify(d) !== JSON.stringify(draftOfItem(item))
      )
    })
    .map((i) => i.key)

  const resolveConflict = {
    useLatest: () => {
      if (!conflict) return
      adopt(conflict)
      const latest = draftsOf(conflict, draftOfItem)
      setDrafts(latest)
      const value: Record<string, I> = {}
      for (const item of conflict.items) {
        const input = toInput(item, draftOfItem(item))
        if (input) value[item.key] = input
      }
      markSaved(value)
      setConflict(null)
    },
    keepMine: () => {
      if (!conflict) return
      const mine = sendable
      const items = changedAgainst(mine, conflict)
      setConflict(null)
      void send({ items }, conflict.etag)
        .then(() => markSaved(mine))
        .catch(onFailure)
    },
  }

  return {
    version,
    adopt,
    reload,
    drafts,
    setItem,
    state,
    flush,
    pendingKeys,
    serverErrors,
    lockedBy,
    conflict,
    resolveConflict,
    changeTechnologies,
  }
}

function draftsOf<D>(version: Version, draftOfItem: (item: Item) => D): Record<string, D> {
  return Object.fromEntries(version.items.map((item) => [item.key, draftOfItem(item)]))
}

/** 최신과 내 초안이 다른 항목만 */
export function conflictFields<D>(
  latest: Version | null,
  drafts: Record<string, D>,
  draftOfItem: (item: Item) => D,
  describe: (draft: D) => string,
) {
  if (!latest) return []
  return latest.items.flatMap((item) => {
    const mine = drafts[item.key]
    if (mine === undefined) return []
    const before = describe(draftOfItem(item))
    const after = describe(mine)
    return before === after ? [] : [{ key: item.key, label: `${item.key} ${item.question}`, before, after }]
  })
}
