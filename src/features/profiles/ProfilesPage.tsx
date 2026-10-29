import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from '@/lib/toast'
import { Avatar } from '@/components/Avatar'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog'
import { IconButton } from '@/components/ui/IconButton'
import { config } from '@/config'
import type { Profile } from '@/data/repos'
import { isStorageAvailable, useProfileMutations, useProfilesState } from '@/data/user/hooks'
import { usePageMeta } from '@/lib/hooks'
import { strings } from '@/lib/strings'
import { cn } from '@/lib/utils'
import { ProfileForm, type ProfileFormValues } from './ProfileForm'

type Editing = { mode: 'create' } | { mode: 'edit'; profile: Profile } | null

export default function ProfilesPage() {
  usePageMeta(strings.profiles.title)
  const { data, isLoading } = useProfilesState()
  const m = useProfileMutations()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [manage, setManage] = useState(false)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<Profile | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const profiles = data?.profiles ?? []
  const atLimit = profiles.length >= config.limits.maxProfiles
  const next = params.get('next')
  const safeNext = next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/profiles') ? next : '/'

  const choose = (p: Profile) =>
    m.setActive.mutate(p.id, {
      onSuccess: () => navigate(safeNext, { replace: true }),
      onError: (e) => toast.error((e as Error).message),
    })

  const onCreate = (v: ProfileFormValues) => {
    setFormError(null)
    m.create.mutate(v, {
      onSuccess: (p) => {
        toast.success(strings.profiles.created(p.name))
        setEditing(null)
        // The very first profile is picked automatically.
        if (profiles.length === 0) choose(p)
      },
      onError: (e) => setFormError((e as Error).message),
    })
  }

  const onEdit = (id: string, v: ProfileFormValues) => {
    setFormError(null)
    m.update.mutate(
      { id, patch: v },
      {
        onSuccess: () => {
          toast.success(strings.profiles.updated)
          setEditing(null)
        },
        onError: (e) => setFormError((e as Error).message),
      },
    )
  }

  const onDelete = () => {
    if (!deleting) return
    m.remove.mutate(deleting.id, {
      onSuccess: () => {
        toast.success(strings.profiles.deleted)
        setDeleting(null)
      },
      onError: (e) => toast.error((e as Error).message),
    })
  }

  if (isLoading) return null
  const firstVisit = profiles.length === 0

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <header className="flex h-20 items-center px-6 text-2xl sm:px-10">
        <Logo />
      </header>
      <main id="main" className="flex flex-1 flex-col items-center justify-center px-4 pb-16 text-center">
        {!isStorageAvailable() && (
          <p role="alert" className="mb-6 max-w-lg rounded-2xl border border-danger/50 bg-danger/10 p-4 text-sm">
            {strings.settings.storageBlocked}
          </p>
        )}
        {firstVisit ? (
          <div className="w-full max-w-md animate-slide-up rounded-3xl border border-border bg-surface p-6 text-left shadow-[var(--shadow)] sm:p-8">
            <h1 className="mb-1 text-center font-display text-3xl font-bold">Welcome to {config.appName}</h1>
            <p className="mb-6 text-center text-muted">{strings.profiles.addTitle} to get started.</p>
            <ProfileForm existingNames={[]} onSubmit={onCreate} submitLabel={strings.profiles.add} busy={m.create.isPending} serverError={formError} />
          </div>
        ) : (
          <>
            <h1 className="mb-10 font-display text-[clamp(2rem,5vw,3rem)] font-bold">
              {manage ? strings.profiles.manageTitle : strings.profiles.title}
            </h1>
            <ul className="flex max-w-4xl flex-wrap justify-center gap-6 sm:gap-8">
              {profiles.map((p) => (
                <li key={p.id} className="relative">
                  <button
                    onClick={() => (manage ? setEditing({ mode: 'edit', profile: p }) : choose(p))}
                    className="group flex w-28 flex-col items-center gap-3 rounded-3xl p-2 sm:w-32"
                    aria-label={manage ? strings.profiles.edit(p.name) : p.name}
                  >
                    <span className="relative transition-transform duration-200 group-hover:-translate-y-1 group-hover:scale-105">
                      <Avatar profile={p} size="xl" className={cn(data?.activeProfileId === p.id && 'ring-4 ring-accent ring-offset-4 ring-offset-bg')} />
                      {manage && (
                        <span className="absolute inset-0 flex items-center justify-center rounded-3xl bg-black/50 text-white">
                          <Pencil className="size-8" aria-hidden />
                        </span>
                      )}
                    </span>
                    <span className="max-w-full truncate font-medium text-muted group-hover:text-text">{p.name}</span>
                    {p.isKids && <span className="-mt-2 text-xs font-semibold text-link">{strings.profiles.kidsBadge}</span>}
                  </button>
                  {manage && (
                    <IconButton
                      label={`${strings.common.delete} ${p.name}`}
                      icon={<Trash2 />}
                      variant="solid"
                      size="sm"
                      className="absolute -right-1 -top-1 text-danger"
                      onClick={() => setDeleting(p)}
                    />
                  )}
                </li>
              ))}
              {!atLimit && (
                <li>
                  <button
                    onClick={() => {
                      setFormError(null)
                      setEditing({ mode: 'create' })
                    }}
                    className="group flex w-28 flex-col items-center gap-3 rounded-3xl p-2 sm:w-32"
                  >
                    <span className="flex size-28 items-center justify-center rounded-3xl border-2 border-dashed border-border text-muted transition-colors group-hover:border-accent group-hover:text-accent-text sm:size-32">
                      <Plus className="size-10" aria-hidden />
                    </span>
                    <span className="font-medium text-muted group-hover:text-text">{strings.profiles.add}</span>
                  </button>
                </li>
              )}
            </ul>
            {atLimit && <p className="mt-6 text-sm text-muted">{strings.profiles.limitReached(config.limits.maxProfiles)}</p>}
            <Button variant="outline" className="mt-12" onClick={() => setManage((v) => !v)} aria-pressed={manage}>
              {manage ? strings.profiles.done : strings.profiles.manage}
            </Button>
            <p className="mt-6 max-w-md text-xs text-muted">{strings.profiles.note}</p>
          </>
        )}
      </main>

      <Dialog
        open={editing != null}
        onOpenChange={(o) => !o && setEditing(null)}
        title={editing?.mode === 'edit' ? strings.profiles.editTitle : strings.profiles.addTitle}
      >
        {editing && (
          <ProfileForm
            key={editing.mode === 'edit' ? editing.profile.id : 'new'}
            initial={editing.mode === 'edit' ? editing.profile : undefined}
            existingNames={profiles.filter((p) => editing.mode === 'create' || p.id !== editing.profile.id).map((p) => p.name)}
            onSubmit={(v) => (editing.mode === 'edit' ? onEdit(editing.profile.id, v) : onCreate(v))}
            onCancel={() => setEditing(null)}
            submitLabel={editing.mode === 'edit' ? strings.common.save : strings.profiles.add}
            busy={m.create.isPending || m.update.isPending}
            serverError={formError}
          />
        )}
      </Dialog>

      <ConfirmDialog
        open={deleting != null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting ? strings.profiles.deleteTitle(deleting.name) : ''}
        body={strings.profiles.deleteBody}
        confirmLabel={strings.common.delete}
        onConfirm={onDelete}
        loading={m.remove.isPending}
      />
    </div>
  )
}
