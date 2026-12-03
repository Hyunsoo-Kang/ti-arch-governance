'use client'

import { useTranslations } from 'next-intl'
import { Fragment } from 'react'
import { SpecTemplateEditor } from './spec-template-editor'
import { type Term, TermRow } from './term-row'

export function TermTree({
  terms,
  editable,
  onSaved,
  onRename,
  onToggle,
  onDelete,
}: {
  terms: Term[]
  editable: boolean
  onSaved: () => Promise<unknown>
  onRename: (term: Term, label: string) => void
  onToggle: (term: Term) => void
  onDelete: (term: Term) => Promise<unknown>
}) {
  const t = useTranslations('taxonomy')
  const childrenOf = (parent: Term) => terms.filter((c) => c.parentId === parent.id)
  const row = (item: Term, depth: number) => (
    <TermRow
      key={item.id}
      term={item}
      depth={depth}
      locked={terms.some((c) => c.parentId === item.id)}
      editable={editable}
      extra={
        depth > 0 ? (
          <SpecTemplateEditor term={item} onSaved={onSaved} />
        ) : editable ? (
          <span className="hidden text-xs text-muted sm:inline">
            {t('subCount', { count: childrenOf(item).length })}
          </span>
        ) : null
      }
      onRename={(label) => onRename(item, label)}
      onToggle={() => onToggle(item)}
      onDelete={() => onDelete(item)}
    />
  )
  return (
    <ul className="divide-y">
      {terms
        .filter((term) => term.parentId === null)
        .map((term) => (
          <Fragment key={term.id}>
            {row(term, 0)}
            {childrenOf(term).map((child) => row(child, 1))}
          </Fragment>
        ))}
    </ul>
  )
}
