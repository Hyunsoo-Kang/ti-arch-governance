'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { CheckCircle2, CornerDownRight, MessageSquare, RotateCcw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { formatRelative } from '@/shared/lib/datetime'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { UserRef } from '@/shared/ui/user-ref'
import { SkeletonList } from '@/shared/ui/skeleton'

type Comment = Schemas['CommentDto']
const BODY_MAX = 4000

export function commentsKey(code: string, versionNo: number) {
  return ['comments', code, versionNo] as const
}

function Composer({
  label,
  placeholder,
  pending,
  onSubmit,
  autoFocus,
}: {
  label: string
  placeholder: string
  pending: boolean
  onSubmit: (body: string) => Promise<unknown>
  autoFocus?: boolean
}) {
  const t = useTranslations('comments')
  const [body, setBody] = useState('')
  const empty = body.trim().length === 0
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (empty) return
        void onSubmit(body).then(() => setBody(''))
      }}
    >
      <textarea
        aria-label={label}
        placeholder={placeholder}
        value={body}
        maxLength={BODY_MAX}
        rows={3}
        autoFocus={autoFocus}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === 'Enter')
            event.currentTarget.form?.requestSubmit()
        }}
        className="min-h-20 w-full resize-y rounded-xl border bg-background px-3.5 py-2.5 text-sm leading-6 transition-colors placeholder:text-muted focus:border-primary focus:outline-none"
      />
      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        <span>{t('hint')}</span>
        <Button type="submit" size="sm" disabled={empty || pending}>
          {t('submit')}
        </Button>
      </div>
    </form>
  )
}

function CommentItem({
  comment,
  canWrite,
  onReply,
  onResolve,
  anchorLabel,
}: {
  comment: Comment
  canWrite: boolean
  anchorLabel: string | null
  onReply: (parentId: string, body: string) => Promise<unknown>
  onResolve: (id: string, resolved: boolean) => void
}) {
  const t = useTranslations('comments')
  const [replying, setReplying] = useState(false)
  const resolved = comment.resolvedAt !== null
  return (
    <li className={cn('rounded-2xl border bg-surface p-4 transition-opacity', resolved && 'opacity-70')}>
      <div className="flex items-center gap-2 text-xs text-muted">
        <UserRef user={comment.author} className="text-sm" />
        <time dateTime={comment.createdAt}>{formatRelative(comment.createdAt)}</time>
        {anchorLabel ? (
          <span className="rounded-full bg-surface-2 px-2 py-0.5 font-medium text-foreground/80">
            {anchorLabel}
          </span>
        ) : null}
        {resolved && comment.resolvedBy ? (
          <span className="ml-auto inline-flex items-center gap-1 font-bold text-st-accepted">
            <CheckCircle2 aria-hidden className="size-3.5" />
            {t('resolvedBy', { name: comment.resolvedBy.name })}
          </span>
        ) : null}
      </div>
      <Markdown source={comment.body} className="mt-2 text-sm" />
      {comment.replies.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-3 rounded-xl bg-surface-2/60 px-4 py-3">
          {comment.replies.map((reply) => (
            <li key={reply.id}>
              <div className="flex items-center gap-2 text-xs text-muted">
                <UserRef user={reply.author} className="text-sm" />
                <time dateTime={reply.createdAt}>{formatRelative(reply.createdAt)}</time>
              </div>
              <Markdown source={reply.body} className="mt-1 text-sm" />
            </li>
          ))}
        </ul>
      ) : null}
      {canWrite ? (
        <div className="mt-3 flex flex-col gap-2">
          <div className="flex gap-1">
            <Button type="button" variant="ghost" size="sm" onClick={() => setReplying((v) => !v)}>
              <CornerDownRight aria-hidden className="size-4" />
              {t('reply')}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => onResolve(comment.id, !resolved)}>
              {resolved ? (
                <RotateCcw aria-hidden className="size-4" />
              ) : (
                <CheckCircle2 aria-hidden className="size-4" />
              )}
              {resolved ? t('reopen') : t('resolve')}
            </Button>
          </div>
          {replying ? (
            <Composer
              label={t('replyLabel')}
              placeholder={t('replyPlaceholder')}
              pending={false}
              autoFocus
              onSubmit={(body) => onReply(comment.id, body).then(() => setReplying(false))}
            />
          ) : null}
        </div>
      ) : null}
    </li>
  )
}

export function CommentThread({
  code,
  versionNo,
  canWrite,
  anchors,
  anchorAllLabel,
}: {
  code: string
  versionNo: number
  canWrite: boolean
  /** 대상 선택의 "전체" 이름(기본: 기준선 전체) */
  anchorAllLabel?: string
  /** 댓글을 달 수 있는 위치(예: 기준선 항목). 주면 작성 시 대상을 고를 수 있다(B9) */
  anchors?: { value: string; label: string }[]
}) {
  const t = useTranslations('comments')
  const [anchor, setAnchor] = useState('all')
  const labelOf = (value: string | null) =>
    value ? (anchors?.find((a) => a.value === value)?.label ?? value) : null
  const problem = useProblemMessage()
  const client = useQueryClient()
  const key = commentsKey(code, versionNo)
  const params = { path: { code, versionNo } }
  const comments = useQuery({
    queryKey: key,
    queryFn: () => unwrap(api.GET('/api/v1/artifacts/{code}/versions/{versionNo}/comments', { params })),
  })
  const refresh = () => client.invalidateQueries({ queryKey: ['comments', code] })
  const add = useMutation({
    mutationFn: (input: { body: string; parentId?: string; anchor?: string }) =>
      unwrap(api.POST('/api/v1/artifacts/{code}/versions/{versionNo}/comments', { params, body: input })),
    onSuccess: refresh,
  })
  const resolve = useMutation({
    mutationFn: ({ id, resolved }: { id: string; resolved: boolean }) => {
      const options = { params: { path: { code, commentId: id } } }
      return unwrap(
        resolved
          ? api.PUT('/api/v1/artifacts/{code}/comments/{commentId}/resolution', options)
          : api.DELETE('/api/v1/artifacts/{code}/comments/{commentId}/resolution', options),
      )
    },
    onSuccess: refresh,
  })
  const list = comments.data ?? []
  const unresolved = list.filter((c) => c.resolvedAt === null).length
  const error = add.error ?? resolve.error

  return (
    <section aria-labelledby="comments-title" className="flex flex-col gap-4">
      <h2 id="comments-title" className="flex items-center gap-2 text-base font-black text-brand">
        <MessageSquare aria-hidden className="size-4" />
        {t('title')}
        {unresolved > 0 ? (
          <span className="rounded-full bg-st-needs/14 px-2 py-0.5 text-xs font-bold text-st-needs">
            {t('unresolved', { count: unresolved })}
          </span>
        ) : null}
      </h2>
      {error ? <Alert tone="error">{problem(error)}</Alert> : null}
      {comments.isPending ? (
        <SkeletonList rows={2} />
      ) : list.length === 0 ? (
        <p className="text-sm text-muted">{canWrite ? t('emptyWritable') : t('empty')}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              canWrite={canWrite}
              onReply={(parentId, body) => add.mutateAsync({ body, parentId })}
              onResolve={(id, resolved) => resolve.mutate({ id, resolved })}
              anchorLabel={labelOf(comment.anchor)}
            />
          ))}
        </ul>
      )}
      {canWrite && anchors && anchors.length > 0 ? (
        <div>
          <SpringDropdown
            size="sm"
            label={t('anchor')}
            placeholder=""
            value={anchor}
            options={[{ value: 'all', label: anchorAllLabel ?? t('anchorAll') }, ...anchors]}
            onChange={setAnchor}
          />
        </div>
      ) : null}
      {canWrite ? (
        <Composer
          label={t('newLabel')}
          placeholder={t('newPlaceholder')}
          pending={add.isPending}
          onSubmit={(body) => add.mutateAsync({ body, ...(anchor !== 'all' ? { anchor } : {}) })}
        />
      ) : (
        <p className="text-xs text-muted">{t('readOnly')}</p>
      )}
    </section>
  )
}
