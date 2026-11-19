import type { ReactNode } from 'react'

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <picture>
          <source srcSet="/logo-white.svg" media="(prefers-color-scheme: dark)" />
          <img src="/logo.svg" alt="" className="mx-auto mb-6 h-8 [[data-theme=dark]_&]:hidden" />
        </picture>
        {children}
      </div>
    </main>
  )
}
