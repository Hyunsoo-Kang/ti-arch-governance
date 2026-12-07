'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState, useTransition } from 'react'

/** 인증 직후 "로그인 완료"를 잠깐 보여 준 뒤 들어가는 중 화면으로 바꾸는 시간(이동은 그 전에 이미 시작한다) */
const DONE_FLASH_MS = 450

/**
 * 로그인·가입을 마치고 앱으로 들어간다. 이동은 인증 응답을 받자마자 시작하고(첫 화면이 API에서 받아 오는 동안
 * 기다리지 않게), 그동안 폼 자리에 '여는 중' 화면을 띄운다
 */
export function useEnterApp(next: string) {
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [entering, setEntering] = useState(false)

  // 로그인 화면을 여는 순간 API를 깨워 둔다 — 운영(Vercel)은 한동안 요청이 없으면 첫 요청이 몇 초 걸린다.
  // 사용자가 코드를 받아 넣는 동안 깨어나 있게
  useEffect(() => {
    void fetch('/api/v1/health', { cache: 'no-store' }).catch(() => undefined)
  }, [])

  /** 코드를 보낸 뒤 불러 두면 들어갈 화면을 미리 받아 둔다 */
  const prepare = useCallback(() => router.prefetch(next), [router, next])

  const enter = useCallback(() => {
    startTransition(() => {
      router.replace(next)
      router.refresh()
    })
    window.setTimeout(() => setEntering(true), DONE_FLASH_MS)
  }, [router, next])

  return { entering, prepare, enter }
}
