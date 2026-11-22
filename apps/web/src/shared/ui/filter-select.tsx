'use client'

import { Check, ChevronDown } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { cn } from '@/shared/lib/cn'

export function FilterSelect<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: V
  options: readonly { value: V; label: string }[]
  onChange: (value: V) => void
}) {
  const current = options.find((o) => o.value === value)
  const active = value !== options[0]?.value
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        className={cn(
          'inline-flex h-9 items-center gap-1.5 rounded-full border bg-background px-3.5 text-[13px] whitespace-nowrap transition-colors hover:border-muted/60 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none data-[state=open]:border-muted/60',
          active ? 'text-foreground' : 'text-muted',
        )}
      >
        <span className="text-muted">{label}</span>
        <span className={cn('font-medium', active ? 'text-foreground' : 'text-muted')}>{current?.label}</span>
        <ChevronDown aria-hidden strokeWidth={1.75} className="size-3.5 text-muted" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          className="z-50 min-w-44 rounded-xl border bg-background p-1 shadow-card data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <DropdownMenu.RadioGroup value={value} onValueChange={(next) => onChange(next as V)}>
            {options.map((option) => (
              <DropdownMenu.RadioItem
                key={option.value}
                value={option.value}
                className="flex h-8 cursor-pointer items-center justify-between gap-4 rounded-md px-2.5 text-[13px] text-foreground outline-none data-[highlighted]:bg-surface-2"
              >
                {option.label}
                <DropdownMenu.ItemIndicator>
                  <Check aria-hidden strokeWidth={2} className="size-3.5" />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
