import { cn } from '@/shared/lib/cn'

export function WordReveal({
  text,
  className,
  delay = 0,
  step = 90,
}: {
  text: string
  className?: string
  delay?: number
  step?: number
}) {
  const lines = text.split('\n')
  let index = 0
  return (
    <span className={cn('block', className)}>
      <span className="sr-only">{text}</span>
      {lines.map((line, li) => (
        <span key={li} aria-hidden className="block">
          {line.split(' ').map((word, wi) => {
            const d = delay + index * step
            index += 1
            return (
              <span key={wi} className="m-word" style={{ ['--d' as string]: `${d}ms` }}>
                {word}
                {wi < line.split(' ').length - 1 ? ' ' : ''}
              </span>
            )
          })}
        </span>
      ))}
    </span>
  )
}
