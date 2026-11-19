import type { ReactNode } from 'react'
import { getTranslations } from 'next-intl/server'
import { FlapText } from '@/shared/ui/flap'
import { WordReveal } from '@/shared/ui/motion/word-reveal'

const AREAS = [
  { code: 'PRN', key: 'principles' },
  { code: 'BSL', key: 'baseline' },
  { code: 'ADR', key: 'adr' },
  { code: 'REV', key: 'review' },
  { code: 'CMP', key: 'compliance' },
] as const

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('landing')
  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <aside className="flex flex-col bg-navy text-white lg:min-h-dvh">
        <div className="m-wipe-down relative isolate min-h-44 flex-1 overflow-hidden">
          <img
            src="/images/kv-airport.jpg"
            alt=""
            className="absolute inset-0 -z-10 size-full object-cover object-[22%_62%]"
          />
          <img
            src="/logo-en-white.svg"
            alt="ASIANA IDT"
            className="m-6 h-auto w-36 drop-shadow lg:m-10 lg:w-44"
          />
        </div>
        <div className="m-row-expand px-6 py-6 lg:px-12 lg:py-12" style={{ ['--d' as string]: '250ms' }}>
          <p className="text-xs font-bold tracking-[0.3em] text-cyan">{t('eyebrow')}</p>
          <h2 className="mt-3 text-3xl leading-tight font-black lg:text-5xl">
            <WordReveal text={t('headline')} delay={650} />
          </h2>
          <p className="mt-4 hidden max-w-md text-sm leading-relaxed text-[#C2D5E8] lg:block">{t('lead')}</p>
          <div className="mt-8 hidden lg:block">
            <div className="mb-3 flex items-baseline gap-3">
              <span className="text-lg font-black">{t('boardTitle')}</span>
              <span className="font-mono text-[11px] tracking-[0.35em] text-cyan">DEPARTURES</span>
            </div>
            <ul className="grid grid-cols-2 gap-x-8 gap-y-2 xl:grid-cols-1">
              {AREAS.map((area, i) => (
                <li key={area.code} className="flex items-center gap-4">
                  <FlapText text={area.code} delay={900 + i * 160} />
                  <span className="text-sm font-bold text-[#E3EFFD]">{t(`areas.${area.key}`)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>
      <main className="flex items-center justify-center px-6 py-12 lg:px-16">
        <div className="w-full max-w-[420px]">
          {children}
          <p className="mt-12 text-center text-xs text-muted">{t('footer')}</p>
        </div>
      </main>
    </div>
  )
}
