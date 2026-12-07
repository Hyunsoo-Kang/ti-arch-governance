import type { SubmitEventHandler, ReactNode } from 'react'

/** 입력 묶음 하나(기본 정보·일정 등). 화면 폼(FormPage) 안에서 쓴다 */
export function FormSection({
  id,
  icon,
  title,
  hint,
  children,
}: {
  id: string
  icon: ReactNode
  title: string
  hint?: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="rounded-2xl border bg-surface p-5 sm:p-6">
      <header className="mb-5 flex items-start gap-3">
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-brand"
        >
          {icon}
        </span>
        <div className="min-w-0 pt-0.5">
          <h2 id={id} className="text-base font-black text-brand">
            {title}
          </h2>
          {hint ? <p className="mt-0.5 text-xs leading-relaxed text-muted">{hint}</p> : null}
        </div>
      </header>
      <div className="flex flex-col gap-5">{children}</div>
    </section>
  )
}

/**
 * 등록·고치기 화면의 뼈대. 넓은 화면: 왼쪽 입력 묶음, 오른쪽 미리 보기와 저장 단추(따라 내려옴).
 * 좁은 화면(모바일): 한 열, 저장 단추는 아래에 붙는다(오른쪽은 AI 메뉴 단추 자리로 비움)
 */
export function FormPage({
  onSubmit,
  aside,
  actions,
  footer,
  children,
}: {
  onSubmit: SubmitEventHandler<HTMLFormElement>
  /** 미리 보기 등 넓은 화면 오른쪽에만 보이는 것 */
  aside?: ReactNode
  /** 취소·저장 단추 */
  actions: ReactNode
  /** 입력 묶음 아래(오류 안내 등) */
  footer?: ReactNode
  children: ReactNode
}) {
  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="grid w-full items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
    >
      <div className="flex min-w-0 flex-col gap-5">
        {children}
        {footer}
        <div className="sticky bottom-0 z-20 -mx-4 flex gap-2 border-t bg-surface/95 py-3 pr-20 pl-4 backdrop-blur sm:-mx-6 sm:pl-6 lg:hidden">
          {actions}
        </div>
      </div>
      <aside className="hidden flex-col gap-4 lg:sticky lg:top-20 lg:flex">
        {aside}
        <div className="flex items-center justify-end gap-2">{actions}</div>
      </aside>
    </form>
  )
}

/** 미리 보기 상자(FormPage aside) */
export function FormPreview({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-2xl border bg-surface p-5">
      <h2 id={id} className="text-sm font-black text-brand">
        {title}
      </h2>
      {children}
    </section>
  )
}
