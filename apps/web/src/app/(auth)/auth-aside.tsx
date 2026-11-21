'use client'

import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { FlapText } from '@/shared/ui/flap'
import { WordReveal } from '@/shared/ui/motion/word-reveal'

const AREAS = [
  { code: 'PRN', key: 'areas.principles' },
  { code: 'BSL', key: 'areas.baseline' },
  { code: 'ADR', key: 'areas.adr' },
  { code: 'REV', key: 'areas.review' },
  { code: 'CMP', key: 'areas.compliance' },
] as const

const STEPS = [
  { code: 'EML', key: 'signup.steps.email' },
  { code: 'TEL', key: 'signup.steps.phone' },
  { code: 'ORG', key: 'signup.steps.org' },
  { code: 'BRD', key: 'signup.steps.board' },
] as const

export function AuthAside() {
  const t = useTranslations('landing')
  const tApp = useTranslations('app')
  const signup = usePathname().startsWith('/signup')
  const prefix = signup ? 'signup.' : ''
  const rows = signup ? STEPS : AREAS

  return (
    <aside className="flex flex-col bg-navy text-white lg:h-dvh lg:overflow-hidden">
      <div
        key={signup ? 'signup' : 'login'}
        className="m-wipe-down relative isolate min-h-44 flex-1 overflow-hidden"
      >
        <img
          src="/images/kv-airport.jpg"
          alt=""
          className={
            signup
              ? 'm-kv-drift absolute inset-0 -z-10 size-full scale-[1.35] object-cover object-[6%_38%]'
              : 'absolute inset-0 -z-10 size-full object-cover object-[22%_62%]'
          }
        />
        {signup ? (
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-gradient-to-t from-navy/70 via-navy/10 to-transparent"
          />
        ) : null}
        <img
          src="/logo-en-white.svg"
          alt={tApp('company')}
          className="m-6 h-auto w-36 drop-shadow lg:m-10 lg:w-44"
        />
      </div>
      <div
        key={signup ? 'signup-copy' : 'login-copy'}
        className="m-row-expand px-6 py-6 lg:px-12 lg:py-10"
        style={{ ['--d' as string]: '250ms' }}
      >
        <p className="text-xs font-bold tracking-[0.3em] text-cyan">{t(`${prefix}eyebrow`)}</p>
        <h2 className="mt-3 text-3xl leading-tight font-black lg:text-5xl">
          <WordReveal text={t(`${prefix}headline`)} delay={650} />
        </h2>
        <p className="mt-4 hidden max-w-md text-sm leading-relaxed text-[#C2D5E8] lg:block">
          {t(`${prefix}lead`)}
        </p>
        <div className="mt-8 hidden lg:block">
          <div className="mb-3 flex items-baseline gap-3">
            <span className="text-lg font-black">{t(`${prefix}boardTitle`)}</span>
            <span className="font-mono text-[11px] tracking-[0.35em] text-cyan">
              {signup ? 'STEPS' : 'DEPARTURES'}
            </span>
          </div>
          <ul className="grid grid-cols-2 gap-x-8 gap-y-2 xl:grid-cols-1">
            {rows.map((row, i) => (
              <li key={row.code} className="flex items-center gap-4">
                <FlapText text={row.code} delay={900 + i * 160} />
                <span className="text-sm font-bold text-[#E3EFFD]">{t(row.key)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </aside>
  )
}
