'use client'

import { Printer } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'

export const PRINT_MUTED = 'text-[#476996]'

/** 반출 기록 요청은 `key`마다 한 번만 보낸다(감사 기록 중복 방지). 다 읽으면 인쇄 창을 연다 */
export function usePrintLoad<T>(load: () => Promise<T>, key: string) {
  const problem = useProblemMessage()
  const [result, setResult] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const started = useRef<string | null>(null)
  useEffect(() => {
    if (started.current === key) return
    started.current = key
    load().then(setResult, (cause: unknown) => setError(problem(cause)))
  }, [key, load, problem])
  useEffect(() => {
    if (!result) return
    const id = window.setTimeout(() => window.print(), 300)
    return () => window.clearTimeout(id)
  }, [result])
  return { result, error }
}

export function PrintStatus({ error, preparing }: { error: string | null; preparing: string }) {
  if (error)
    return (
      <main className="mx-auto max-w-xl p-10">
        <Alert tone="error">{error}</Alert>
      </main>
    )
  return (
    <main className="p-10 text-center text-sm text-muted" role="status">
      {preparing}
    </main>
  )
}

export function PrintSheet({
  mark,
  eyebrow,
  title,
  meta,
  printLabel,
  className,
  children,
}: {
  mark: string
  eyebrow: string
  title: string
  meta: ReactNode
  printLabel: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className="print-sheet bg-white text-[#0b1437]">
      <div className="print-mark print-mark-top">{mark}</div>
      <div className="print-mark print-mark-bottom">{mark}</div>
      <div className={cn('mx-auto flex max-w-4xl flex-col gap-6 px-8 py-12', className)}>
        <header className="flex items-start justify-between gap-6 border-b pb-6">
          <div>
            <p className="text-xs font-bold tracking-[0.3em] text-[#1e64dc]">{eyebrow}</p>
            <h1 className="mt-2 text-3xl font-black">{title}</h1>
            <div className={cn('mt-1 text-sm', PRINT_MUTED)}>{meta}</div>
            <p className={cn('mt-2 text-xs', PRINT_MUTED)}>{mark}</p>
          </div>
          <Button
            type="button"
            size="sm"
            className="shrink-0 whitespace-nowrap print:hidden"
            onClick={() => window.print()}
          >
            <Printer aria-hidden className="size-4" />
            {printLabel}
          </Button>
        </header>
        {children}
      </div>
    </div>
  )
}

export function PrintSection({
  title,
  className,
  children,
}: {
  title: string
  className?: string
  children: ReactNode
}) {
  return (
    <section className={cn('break-inside-avoid-page', className)}>
      <h2 className="border-b pb-1 text-base font-black">{title}</h2>
      <div className="mt-2 text-sm">{children}</div>
    </section>
  )
}
