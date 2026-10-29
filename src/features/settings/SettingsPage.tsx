import { useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, History, Monitor, Moon, RotateCcw, Sun, Upload } from 'lucide-react'
import { toast } from '@/lib/toast'
import { Avatar } from '@/components/Avatar'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/Dialog'
import { Select } from '@/components/ui/Select'
import { Switch } from '@/components/ui/misc'
import type { ExportFile } from '@/data/repos/transfer'
import type { ThemePref } from '@/data/repos'
import {
  isStorageAvailable,
  useActiveProfile,
  useDataTransfer,
  useProfileMutations,
  useProgressMutations,
  useSettings,
  useUpdateSettings,
} from '@/data/user/hooks'
import { usePageMeta } from '@/lib/hooks'
import { strings } from '@/lib/strings'
import { cn } from '@/lib/utils'

const SUBTITLE_LANGS = [
  { value: '', label: strings.settings.subtitleOff },
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Español' },
  { value: 'fr', label: 'Français' },
  { value: 'it', label: 'Italiano' },
  { value: 'ne', label: 'नेपाली' },
]

type Confirm = 'history' | 'import' | 'reset' | null

export default function SettingsPage() {
  usePageMeta(strings.settings.title)
  const settings = useSettings()
  const update = useUpdateSettings()
  const profile = useActiveProfile()
  const profileM = useProfileMutations()
  const progressM = useProgressMutations()
  const transfer = useDataTransfer()
  const navigate = useNavigate()
  const fileInput = useRef<HTMLInputElement>(null)
  const [confirm, setConfirm] = useState<Confirm>(null)
  const [pendingImport, setPendingImport] = useState<ExportFile | null>(null)

  const save = (patch: Parameters<typeof update.mutate>[0]) =>
    update.mutate(patch, { onError: () => toast.error(strings.settings.storageBlocked) })

  const onPickFile = async (file: File | undefined) => {
    if (!file) return
    const res = await transfer.readFile(file)
    if (fileInput.current) fileInput.current.value = ''
    if (!res.ok) {
      toast.error(strings.settings.importFailed, { description: res.error })
      return
    }
    setPendingImport(res.file)
    setConfirm('import')
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 lg:py-10">
      <h1 className="mb-8 font-display text-3xl font-bold sm:text-4xl">{strings.settings.title}</h1>

      {!isStorageAvailable() && (
        <p role="alert" className="mb-6 rounded-2xl border border-danger/50 bg-danger/10 p-4 text-sm">
          {strings.settings.storageBlocked}
        </p>
      )}

      <Card title={strings.settings.appearance}>
        <fieldset>
          <legend className="mb-3 font-medium">{strings.settings.theme}</legend>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={strings.settings.theme}>
            {(
              [
                ['system', Monitor],
                ['light', Sun],
                ['dark', Moon],
              ] as [ThemePref, typeof Sun][]
            ).map(([value, Icon]) => (
              <button
                key={value}
                role="radio"
                aria-checked={settings.theme === value}
                onClick={() => save({ theme: value })}
                className={cn(
                  'flex flex-col items-center gap-2 rounded-2xl border p-4 text-sm font-medium transition-colors',
                  settings.theme === value ? 'border-accent bg-accent/10 text-accent-text' : 'border-border hover:border-muted',
                )}
              >
                <Icon className="size-5" aria-hidden />
                {strings.settings.themes[value]}
              </button>
            ))}
          </div>
        </fieldset>
        <Select
          showLabel
          label={strings.settings.language}
          value={settings.language}
          onValueChange={(v) => {
            if (v === 'ne') {
              toast(strings.settings.languages.ne)
              return
            }
            save({ language: v as 'en' })
          }}
          options={[
            { value: 'en', label: strings.settings.languages.en },
            { value: 'ne', label: strings.settings.languages.ne },
          ]}
        />
      </Card>

      <Card title={strings.settings.playback}>
        <Switch
          id="autoplay-next"
          checked={settings.autoplayNext}
          onCheckedChange={(v) => save({ autoplayNext: v })}
          label={strings.settings.autoplayNext}
          description={strings.settings.autoplayNextHint}
        />
        {profile && (
          <div className="flex flex-col gap-2">
            <Select
              showLabel
              label={`${strings.settings.subtitleLang} (${profile.name})`}
              value={profile.subtitleLang ?? ''}
              onValueChange={(v) => profileM.update.mutate({ id: profile.id, patch: { subtitleLang: v || null } })}
              options={SUBTITLE_LANGS}
            />
          </div>
        )}
      </Card>

      <Card title={strings.settings.data} description={strings.settings.dataHint}>
        {profile && (
          <Action
            icon={<History className="size-5" aria-hidden />}
            title={strings.settings.clearHistory}
            body={
              <span className="inline-flex items-center gap-2">
                <Avatar profile={profile} size="sm" className="size-5 rounded-md text-[9px]" /> {profile.name}
              </span>
            }
          >
            <Button variant="outline" size="sm" onClick={() => setConfirm('history')}>
              {strings.common.clear}
            </Button>
          </Action>
        )}
        <Action icon={<Download className="size-5" aria-hidden />} title={strings.settings.export} body={strings.settings.exportHint}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              transfer.exportAll()
              toast.success(strings.settings.exported)
            }}
          >
            {strings.settings.export}
          </Button>
        </Action>
        <Action icon={<Upload className="size-5" aria-hidden />} title={strings.settings.import} body={strings.settings.importHint}>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            id="import-file"
            aria-label={strings.settings.import}
            tabIndex={-1}
            onChange={(e) => onPickFile(e.target.files?.[0])}
          />
          <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
            {strings.settings.import}
          </Button>
        </Action>
        <Action icon={<RotateCcw className="size-5 text-danger" aria-hidden />} title={strings.settings.reset} body={strings.settings.resetBody}>
          <Button variant="danger" size="sm" onClick={() => setConfirm('reset')}>
            {strings.settings.reset}
          </Button>
        </Action>
      </Card>

      <ConfirmDialog
        open={confirm === 'history'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`${strings.settings.clearHistory}?`}
        body={strings.settings.clearHistoryBody}
        confirmLabel={strings.common.clear}
        loading={progressM.clear.isPending}
        onConfirm={() =>
          progressM.clear.mutate(undefined, {
            onSuccess: () => {
              toast.success(strings.settings.historyCleared)
              setConfirm(null)
            },
          })
        }
      />
      <ConfirmDialog
        open={confirm === 'import'}
        onOpenChange={(o) => {
          if (!o) {
            setConfirm(null)
            setPendingImport(null)
          }
        }}
        title={strings.settings.importConfirmTitle}
        body={
          <>
            {strings.settings.importConfirmBody}{' '}
            {pendingImport && `(${pendingImport.data.profiles.profiles.length} profiles, exported ${new Date(pendingImport.exportedAt).toLocaleDateString()})`}
          </>
        }
        confirmLabel={strings.settings.import}
        onConfirm={async () => {
          if (!pendingImport) return
          try {
            await transfer.apply(pendingImport)
          } catch (e) {
            // applyImport has already put the previous data back.
            toast.error(e instanceof Error ? e.message : strings.settings.importSaveFailed)
            setConfirm(null)
            setPendingImport(null)
            return
          }
          setConfirm(null)
          setPendingImport(null)
          toast.success(strings.settings.imported)
          navigate('/profiles')
        }}
      />
      <ConfirmDialog
        open={confirm === 'reset'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`${strings.settings.reset}?`}
        body={strings.settings.resetBody}
        confirmLabel={strings.settings.reset}
        onConfirm={async () => {
          await transfer.resetAll()
          setConfirm(null)
          toast.success(strings.settings.resetDone)
          navigate('/profiles', { replace: true })
        }}
      />
    </div>
  )
}

function Card({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="mb-6 rounded-3xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      <div className="mt-5 flex flex-col gap-6">{children}</div>
    </section>
  )
}

function Action({ icon, title, body, children }: { icon: ReactNode; title: string; body: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-2">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        <p className="text-sm text-muted">{body}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}
