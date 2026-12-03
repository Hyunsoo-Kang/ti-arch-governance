import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/shared/lib/cn'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg text-sm font-bold transition-colors disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-action text-white hover:bg-action-hover',
        outline: 'border bg-background hover:bg-surface-2',
        ghost: 'hover:bg-surface-2',
        link: 'text-link underline-offset-4 hover:underline',
      },
      size: {
        lg: 'h-12 px-5 text-base',
        md: 'h-10 px-4',
        toolbar: 'h-9 px-3.5 text-[13px]',
        sm: 'h-8 px-3',
        icon: 'size-9',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

/** 이미지 머리 영역 위의 반투명 버튼 */
export const heroButtonClass =
  'rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20'

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'button'
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />
}
