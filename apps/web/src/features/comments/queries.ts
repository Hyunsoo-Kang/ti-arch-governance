'use client'

import { queryOptions } from '@tanstack/react-query'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'

export const commentKeys = {
  artifact: (code: string) => ['comments', code] as const,
  version: (code: string, versionNo: number) => ['comments', code, versionNo] as const,
}

export const commentQueries = {
  version: (code: string, versionNo: number) =>
    queryOptions({
      queryKey: commentKeys.version(code, versionNo),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/artifacts/{code}/versions/{versionNo}/comments', {
            params: { path: { code, versionNo } },
          }),
        ),
    }),
}
