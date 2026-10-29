import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo } from 'react'
import { storage } from '@/lib/storage'
import { applyImport, buildExport, downloadJson, parseImport, type ExportFile } from '@/data/repos/transfer'
import {
  DEFAULT_SETTINGS,
  repos,
  type ListItem,
  type MediaTypeT,
  type Profile,
  type ProgressItem,
  type RatingItem,
  type Settings,
} from '@/data/repos'

/**
 * TanStack Query hooks over the repositories. Components use these and never
 * touch storage directly (plan section 9).
 */
export const userKeys = {
  all: ['user'] as const,
  profiles: ['user', 'profiles'] as const,
  settings: ['user', 'settings'] as const,
  list: (pid: string) => ['user', 'list', pid] as const,
  progress: (pid: string) => ['user', 'progress', pid] as const,
  ratings: (pid: string) => ['user', 'ratings', pid] as const,
  searches: (pid: string) => ['user', 'searches', pid] as const,
}

const local = { staleTime: Infinity, gcTime: Infinity, retry: false } as const

/* ---------- profiles ---------- */

export function useProfilesState() {
  return useQuery({ queryKey: userKeys.profiles, queryFn: () => repos.profiles.getState(), ...local })
}

export function useActiveProfile(): Profile | null {
  const { data } = useProfilesState()
  return useMemo(
    () => data?.profiles.find((p) => p.id === data.activeProfileId) ?? null,
    [data],
  )
}

export function useProfileMutations() {
  const qc = useQueryClient()
  const done = () => qc.invalidateQueries({ queryKey: userKeys.profiles })
  return {
    create: useMutation({
      mutationFn: (input: Pick<Profile, 'name' | 'avatarColor' | 'isKids'>) => repos.profiles.create(input),
      onSettled: done,
    }),
    update: useMutation({
      mutationFn: ({ id, patch }: { id: string; patch: Partial<Omit<Profile, 'id' | 'createdAt'>> }) =>
        repos.profiles.update(id, patch),
      onSettled: done,
    }),
    remove: useMutation({
      mutationFn: (id: string) => repos.profiles.remove(id),
      onSettled: () => qc.invalidateQueries({ queryKey: userKeys.all }),
    }),
    setActive: useMutation({
      mutationFn: (id: string | null) => repos.profiles.setActive(id),
      onSettled: done,
    }),
  }
}

/* ---------- my list ---------- */

export function useMyList() {
  const pid = useActiveProfile()?.id
  return useQuery({
    queryKey: userKeys.list(pid ?? 'none'),
    queryFn: () => repos.list.getAll(pid!),
    enabled: Boolean(pid),
    ...local,
  })
}

export function useIsInList(tmdbId: number, mediaType: MediaTypeT) {
  const { data } = useMyList()
  return Boolean(data?.some((i) => i.tmdbId === tmdbId && i.mediaType === mediaType))
}

export function useToggleList() {
  const qc = useQueryClient()
  const pid = useActiveProfile()?.id
  return useMutation({
    mutationFn: async ({ tmdbId, mediaType, add }: { tmdbId: number; mediaType: MediaTypeT; add: boolean }) => {
      if (!pid) throw new Error('No active profile')
      if (add) await repos.list.add(pid, { tmdbId, mediaType, addedAt: Date.now() })
      else await repos.list.remove(pid, tmdbId, mediaType)
      return add
    },
    // Optimistic update so the button flips instantly.
    onMutate: async ({ tmdbId, mediaType, add }) => {
      if (!pid) return
      const key = userKeys.list(pid)
      await qc.cancelQueries({ queryKey: key })
      const prev = qc.getQueryData<ListItem[]>(key)
      const rest = (prev ?? []).filter((i) => !(i.tmdbId === tmdbId && i.mediaType === mediaType))
      qc.setQueryData<ListItem[]>(key, add ? [{ tmdbId, mediaType, addedAt: Date.now() }, ...rest] : rest)
      return { prev }
    },
    onError: (_e, _v, ctx) => {
      if (pid && ctx?.prev) qc.setQueryData(userKeys.list(pid), ctx.prev)
    },
    onSettled: () => {
      if (pid) qc.invalidateQueries({ queryKey: userKeys.list(pid) })
    },
  })
}

/* ---------- progress / continue watching ---------- */

export function useProgress() {
  const pid = useActiveProfile()?.id
  return useQuery({
    queryKey: userKeys.progress(pid ?? 'none'),
    queryFn: () => repos.progress.getAll(pid!),
    enabled: Boolean(pid),
    ...local,
  })
}

export function isFinished(p: Pick<ProgressItem, 'positionSec' | 'durationSec'>) {
  return p.durationSec > 0 && p.positionSec / p.durationSec >= 0.95
}

/** One entry per title: the newest unfinished progress (for series, the newest episode). */
export function useContinueWatching() {
  const { data, ...rest } = useProgress()
  const items = useMemo(() => {
    const seen = new Set<string>()
    const out: ProgressItem[] = []
    for (const p of data ?? []) {
      const k = `${p.mediaType}:${p.tmdbId}`
      if (seen.has(k)) continue
      seen.add(k)
      if (!isFinished(p) && p.positionSec >= 5) out.push(p)
    }
    return out
  }, [data])
  return { ...rest, data: items }
}

export function useTitleProgress(tmdbId: number, mediaType: MediaTypeT) {
  const { data } = useProgress()
  return useMemo(() => (data ?? []).filter((p) => p.tmdbId === tmdbId && p.mediaType === mediaType), [
    data,
    tmdbId,
    mediaType,
  ])
}

export function useProgressWriter() {
  const qc = useQueryClient()
  const pid = useActiveProfile()?.id
  return useCallback(
    async (item: Omit<ProgressItem, 'updatedAt'>) => {
      if (!pid) return
      const full = { ...item, updatedAt: Date.now() }
      try {
        await repos.progress.save(pid, full)
      } catch (e) {
        console.warn('[progress] save failed', e)
        return
      }
      qc.setQueryData<ProgressItem[]>(userKeys.progress(pid), (prev) => {
        const rest = (prev ?? []).filter(
          (i) =>
            !(
              i.tmdbId === item.tmdbId &&
              i.mediaType === item.mediaType &&
              (item.mediaType === 'movie' || (i.season === item.season && i.episode === item.episode))
            ),
        )
        return [full, ...rest]
      })
    },
    [pid, qc],
  )
}

export function useProgressMutations() {
  const qc = useQueryClient()
  const pid = useActiveProfile()?.id
  const done = () => pid && qc.invalidateQueries({ queryKey: userKeys.progress(pid) })
  return {
    remove: useMutation({
      mutationFn: ({ tmdbId, mediaType }: { tmdbId: number; mediaType: MediaTypeT }) =>
        repos.progress.remove(pid!, tmdbId, mediaType),
      onSettled: done,
    }),
    clear: useMutation({ mutationFn: () => repos.progress.clear(pid!), onSettled: done }),
  }
}

/* ---------- ratings ---------- */

export function useRatings() {
  const pid = useActiveProfile()?.id
  return useQuery({
    queryKey: userKeys.ratings(pid ?? 'none'),
    queryFn: () => repos.ratings.getAll(pid!),
    enabled: Boolean(pid),
    ...local,
  })
}

export function useRating(tmdbId: number, mediaType: MediaTypeT): 1 | -1 | 0 {
  const { data } = useRatings()
  return data?.find((r) => r.tmdbId === tmdbId && r.mediaType === mediaType)?.value ?? 0
}

export function useRate() {
  const qc = useQueryClient()
  const pid = useActiveProfile()?.id
  return useMutation({
    mutationFn: async ({ tmdbId, mediaType, value }: { tmdbId: number; mediaType: MediaTypeT; value: 1 | -1 | 0 }) => {
      if (!pid) throw new Error('No active profile')
      if (value === 0) await repos.ratings.remove(pid, tmdbId, mediaType)
      else await repos.ratings.set(pid, { tmdbId, mediaType, value, ratedAt: Date.now() })
      return value
    },
    onMutate: async ({ tmdbId, mediaType, value }) => {
      if (!pid) return
      const key = userKeys.ratings(pid)
      const prev = qc.getQueryData<RatingItem[]>(key)
      const rest = (prev ?? []).filter((r) => !(r.tmdbId === tmdbId && r.mediaType === mediaType))
      qc.setQueryData<RatingItem[]>(key, value === 0 ? rest : [{ tmdbId, mediaType, value, ratedAt: Date.now() }, ...rest])
      return { prev }
    },
    onError: (_e, _v, ctx) => {
      if (pid && ctx?.prev) qc.setQueryData(userKeys.ratings(pid), ctx.prev)
    },
    // Re-reads storage so a failed write never leaves the optimistic value on screen.
    onSettled: () => {
      if (pid) qc.invalidateQueries({ queryKey: userKeys.ratings(pid) })
    },
  })
}

/* ---------- recent searches ---------- */

export function useRecentSearches() {
  const qc = useQueryClient()
  const pid = useActiveProfile()?.id
  const query = useQuery({
    queryKey: userKeys.searches(pid ?? 'none'),
    queryFn: () => repos.searches.getAll(pid!),
    enabled: Boolean(pid),
    ...local,
  })
  const add = useCallback(
    async (term: string) => {
      if (!pid) return
      try {
        qc.setQueryData(userKeys.searches(pid), await repos.searches.add(pid, term))
      } catch {
        /* storage full: recents are best-effort */
      }
    },
    [pid, qc],
  )
  const remove = useCallback(
    async (term: string) => {
      if (!pid) return
      try {
        await repos.searches.remove(pid, term)
      } catch (e) {
        // Called from a click handler that does not await: never let it reject.
        console.warn('[searches] remove failed', e)
        return
      }
      qc.invalidateQueries({ queryKey: userKeys.searches(pid) })
    },
    [pid, qc],
  )
  const clear = useCallback(async () => {
    if (!pid) return
    await repos.searches.clear(pid)
    qc.invalidateQueries({ queryKey: userKeys.searches(pid) })
  }, [pid, qc])
  return { recents: query.data ?? [], add, remove, clear }
}

/* ---------- settings ---------- */

export function useSettings(): Settings {
  const { data } = useQuery({ queryKey: userKeys.settings, queryFn: () => repos.settings.get(), ...local })
  return data ?? DEFAULT_SETTINGS
}

export function useUpdateSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (patch: Partial<Settings>) => repos.settings.update(patch),
    onMutate: (patch) => {
      const prev = qc.getQueryData<Settings>(userKeys.settings) ?? DEFAULT_SETTINGS
      qc.setQueryData(userKeys.settings, { ...prev, ...patch })
      return { prev }
    },
    onError: (_e, _v, ctx) => ctx && qc.setQueryData(userKeys.settings, ctx.prev),
  })
}

/* ---------- cross-tab sync ---------- */

/** Keeps two open tabs in sync by re-reading user data when another tab writes. */
export function useStorageSync() {
  const qc = useQueryClient()
  useEffect(
    () =>
      storage.subscribe(() => {
        qc.invalidateQueries({ queryKey: userKeys.all })
      }),
    [qc],
  )
}

/** Whether browser storage works (it can be blocked in private windows). */
export function isStorageAvailable() {
  return storage.available()
}

/** Export, import and reset of everything stored in this browser. */
export function useDataTransfer() {
  const qc = useQueryClient()
  const refresh = () => qc.invalidateQueries({ queryKey: userKeys.all })
  return {
    exportAll: () => {
      const file = buildExport()
      downloadJson(`dipflix-export-${new Date().toISOString().slice(0, 10)}.json`, file)
    },
    /** Validates first; nothing is replaced unless the file is valid. */
    readFile: async (file: File) => {
      let json: unknown
      try {
        json = JSON.parse(await file.text())
      } catch {
        return { ok: false as const, error: 'Not a JSON file' }
      }
      return parseImport(json)
    },
    apply: async (file: ExportFile) => {
      applyImport(file)
      await refresh()
    },
    resetAll: async () => {
      storage.clearAll()
      qc.removeQueries({ queryKey: userKeys.all })
      await refresh()
    },
  }
}
