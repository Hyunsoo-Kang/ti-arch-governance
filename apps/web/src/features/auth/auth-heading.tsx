export function AuthHeading({ eyebrow, title, lead }: { eyebrow: string; title: string; lead: string }) {
  return (
    <header className="mb-8 [@media(max-height:760px)]:mb-5">
      <p className="text-xs font-bold tracking-[0.3em] text-primary">{eyebrow}</p>
      <h1 className="mt-2 text-[32px] leading-tight font-black text-brand">{title}</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">{lead}</p>
    </header>
  )
}
