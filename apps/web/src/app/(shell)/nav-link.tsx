'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/shared/lib/cn'

export function NavLink({ href, label, exact = false }: { href: string; label: string; exact?: boolean }) {
  const pathname = usePathname()
  const active = exact ? pathname === href : pathname.startsWith(href)
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'rounded-full px-3 py-1.5 text-sm font-bold whitespace-nowrap transition-colors',
        active ? 'bg-white text-navy' : 'text-[#C2D5E8] hover:bg-white/10 hover:text-white',
      )}
    >
      {label}
    </Link>
  )
}
