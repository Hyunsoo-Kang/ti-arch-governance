import { toApiError } from './problem'

export async function unwrap<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  const { data, error, response } = await call.catch((cause: unknown) => {
    throw toApiError(cause)
  })
  if (!response.ok) throw toApiError(error, response)
  return data as T
}
