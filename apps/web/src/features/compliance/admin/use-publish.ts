'use client'

import { useSubmit } from '@/shared/lib/use-submit'

const SETTLE_MS = 900

export function usePublish(call: () => Promise<unknown>, onPublished: () => void) {
  const submit = useSubmit()

  async function publish() {
    const ok = await submit.run(call)
    if (!ok) return
    window.setTimeout(() => {
      submit.reset()
      onPublished()
    }, SETTLE_MS)
  }

  return { state: submit.state, error: submit.error, publish }
}
