import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/api/client'
import { sessionKey } from '@/features/auth/hooks'

export function createQueryClient() {
  // A 401 from any request means the session ended: re-reading it makes the session gate go to the login page.
  const onError = (err: unknown) => {
    if (err instanceof ApiError && err.status === 401) void client.invalidateQueries({ queryKey: sessionKey })
  }
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: (err, query) => query.queryKey[0] !== sessionKey[0] && onError(err) }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        // Live events invalidate what changed; no need to refetch on focus.
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Client errors (4xx) won't fix themselves on retry.
        retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
      },
    },
  })
  return client
}
