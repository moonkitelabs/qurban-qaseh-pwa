import { QueryClient, useMutation, useQuery, type QueryKey } from '@tanstack/react-query'
import { api, ApiError } from '@/api'
import { toast } from '@/components/ui'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      refetchOnWindowFocus: false,
      retry: (count, err) => !(err instanceof ApiError && err.status > 0 && err.status < 500) && count < 2,
    },
  },
})

/** Every mutation invalidates all queries, so a change in one portal shows everywhere. */
export function useApiMutation<V, R>(fn: (v: V) => Promise<R>, opts: { success?: string | ((r: R) => string); onSuccess?: (r: R, v: V) => void; silentError?: boolean } = {}) {
  return useMutation<R, Error, V>({
    mutationFn: fn,
    onSuccess: (r, v) => {
      queryClient.invalidateQueries()
      if (opts.success) toast.ok(typeof opts.success === 'function' ? opts.success(r) : opts.success)
      opts.onSuccess?.(r, v)
    },
    onError: (e) => { if (!opts.silentError) toast.bad(e.message) },
  })
}

export function useApi<T>(key: QueryKey, fn: () => Promise<T>, opts: { enabled?: boolean; staleTime?: number } = {}) {
  return useQuery<T, Error>({ queryKey: key, queryFn: fn, ...opts })
}

export const usePublicSettings = () => useApi(['public-settings'], api.settings.getPublicSettings, { staleTime: 30_000 })
export const useOrganisationProfile = () => useApi(['organisation-profile'], api.content.getOrganisationProfile, { staleTime: 30_000 })
