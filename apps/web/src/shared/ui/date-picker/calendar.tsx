'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ComponentProps } from 'react'
import { DayPicker } from 'react-day-picker'
import { ko } from 'react-day-picker/locale'
import { cn } from '@/shared/lib/cn'

/** react-day-picker를 우리 색·모양으로. 스타일 시트는 쓰지 않고 칸마다 클래스를 준다 */
export function Calendar({ className, classNames, ...props }: ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      locale={ko}
      showOutsideDays
      className={cn('relative', className)}
      classNames={{
        months: 'flex flex-col gap-5 sm:flex-row',
        month: 'flex flex-col gap-3',
        month_caption: 'flex h-8 items-center justify-center',
        caption_label: 'font-mono text-sm font-black text-brand tabular-nums',
        nav: 'absolute inset-x-0 top-0 flex h-8 items-center justify-between',
        button_previous:
          'grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-30',
        button_next:
          'grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-30',
        month_grid: 'border-collapse',
        weekdays: 'flex',
        weekday: 'w-10 pb-1 text-center text-[11px] font-bold text-muted first:text-danger/80',
        week: 'mt-1 flex',
        day: 'group relative size-10 p-0 text-center',
        day_button:
          'relative z-10 size-10 rounded-full text-sm font-bold text-foreground tabular-nums transition-all duration-150 hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none group-data-[selected]:hover:bg-primary',
        selected: '[&>button]:bg-primary [&>button]:text-white [&>button]:shadow-card',
        today: '[&>button]:ring-1 [&>button]:ring-primary/60 [&>button]:ring-inset',
        outside: '[&>button]:text-muted/40',
        disabled: '[&>button]:pointer-events-none [&>button]:text-muted/30',
        range_start: 'rounded-l-full bg-primary/12',
        range_end: 'rounded-r-full bg-primary/12',
        range_middle:
          'bg-primary/12 [&>button]:!bg-transparent [&>button]:!text-foreground [&>button]:!shadow-none',
        hidden: 'invisible',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === 'left' ? (
            <ChevronLeft aria-hidden className="size-4" />
          ) : (
            <ChevronRight aria-hidden className="size-4" />
          ),
      }}
      {...props}
    />
  )
}
