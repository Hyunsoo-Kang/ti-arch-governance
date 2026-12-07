'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'

/** 인증 직후 "로그인 완료"를 잠깐 보여 준 뒤 들어가는 중 화면으로 바꾸는 시간(이동은 그 전에 이미 시작한다) */
const DONE_FLASH_MS = 450

/**
 * 로그인·가입을 마치고 앱으로 들어간다. 이동은 인증 응답을 받자마자 시작하고(첫 화면이 API에서 받아 오는 동안
 * 기다리지 않게), 그동안 폼 자리에 '여는 중' 화면을 띄운다
 */
export function useEnterApp(next: string) {
  const router = useRouter()
  const [entering, setEntering] = useState(false)

  // 로그인 화면을 여는 순간 API를 깨워 둔다 — 운영(Vercel)은 한동안 요청이 없으면 첫 요청이 몇 초 걸린다.
  // 사용자가 코드를 받아 넣는 동안 깨어나 있게. 응답 본문까지 읽어 요청을 끝낸다(안 읽으면 요청이 열린 채 남는다)
  useEffect(() => {
    void fetch('/api/v1/health', { cache: 'no-store' })
      .then((res) => res.text())
      .catch(() => undefined)
  }, [])

  const enter = useCallback(() => {
    // 들어갈 화면은 미리 받아 두지 않는다 — 로그인 전에 받으면 '로그인 화면으로 보냄' 응답이 남아 이동이 막힌다
    router.replace(next)
    router.refresh()
    window.setTimeout(() => setEntering(true), DONE_FLASH_MS)
  }, [router, next])

  return { entering, enter }
}
