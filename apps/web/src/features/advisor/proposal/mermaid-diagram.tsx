'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useId, useState } from 'react'

/** 화면 색에 맞춘 도식 색(mermaid는 hex만 받는다) */
const DARK = {
  darkMode: true,
  background: '#0b1430',
  primaryColor: '#17244a',
  primaryTextColor: '#e6ecff',
  primaryBorderColor: '#4f7cff',
  secondaryColor: '#1c2b55',
  tertiaryColor: '#111c3d',
  lineColor: '#8ea3d6',
  textColor: '#c9d4f2',
  clusterBkg: '#0f1a3a',
  clusterBorder: '#2f3f72',
  edgeLabelBackground: '#0b1430',
}
const LIGHT = {
  background: '#ffffff',
  primaryColor: '#eef3ff',
  primaryTextColor: '#0f172a',
  primaryBorderColor: '#4f6bd8',
  secondaryColor: '#f1f5f9',
  tertiaryColor: '#f8fafc',
  lineColor: '#64748b',
  textColor: '#334155',
  clusterBkg: '#f8fafc',
  clusterBorder: '#cbd5e1',
  edgeLabelBackground: '#ffffff',
}

/** 화면이 어두운 테마인가(data-theme 우선, 없으면 시스템 설정) */
function isDark(): boolean {
  const theme = document.documentElement.dataset['theme']
  if (theme) return theme === 'dark'
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

/** 테마가 바뀌면 다시 그린다 */
function useDark(): boolean | null {
  const [dark, setDark] = useState<boolean | null>(null)
  useEffect(() => {
    const update = () => setDark(isDark())
    update()
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', update)
    return () => {
      observer.disconnect()
      media.removeEventListener('change', update)
    }
  }, [])
  return dark
}

/**
 * 제안 본문의 ```mermaid 블록을 그림으로(054). mermaid는 무거워 처음 쓸 때 불러온다.
 * securityLevel strict: 라벨의 HTML·클릭 동작을 막고 SVG를 정리한다. 그리지 못하면 코드를 그대로 보인다.
 * 원본 코드는 펼쳐 복사할 수 있다(PPT·다른 도구로 옮길 때).
 */
export function MermaidDiagram({ code }: { code: string }) {
  const t = useTranslations('advisor.proposal.diagram')
  const id = `mmd-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const dark = useDark()
  const [svg, setSvg] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (dark === null) return
    const run = { live: true }
    void (async () => {
      try {
        const { default: mermaid } = await import('mermaid')
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'base',
          themeVariables: dark ? DARK : LIGHT,
          fontFamily: 'inherit',
          flowchart: { htmlLabels: true, useMaxWidth: true },
        })
        const { svg: rendered } = await mermaid.render(`${id}-${dark ? 'd' : 'l'}`, code)
        if (run.live) {
          setSvg(rendered)
          setFailed(false)
        }
      } catch {
        if (run.live) setFailed(true)
        // mermaid가 실패하면 body 끝에 오류 그림을 남긴다
        document.getElementById(`d${id}-${dark ? 'd' : 'l'}`)?.remove()
      }
    })()
    return () => {
      run.live = false
    }
  }, [code, dark, id])

  if (failed)
    return (
      <div className="not-prose my-3">
        <p className="mb-1 text-xs text-muted">{t('failed')}</p>
        <pre>
          <code>{code}</code>
        </pre>
      </div>
    )
  return (
    <figure className="my-4 rounded-xl border bg-background/40 p-3">
      {svg ? (
        // mermaid strict 모드가 DOMPurify로 정리한 SVG
        <div
          className="flex justify-center overflow-x-auto [&_svg]:h-auto"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="h-40 animate-pulse rounded-lg bg-surface-2" aria-label={t('loading')} />
      )}
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer text-muted">{t('source')}</summary>
        <pre className="mt-2">
          <code>{code}</code>
        </pre>
      </details>
    </figure>
  )
}
