import { zodResolver } from '@hookform/resolvers/zod'
import { Check } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from '@/lib/zod'
import { Avatar } from '@/components/Avatar'
import { Button } from '@/components/ui/Button'
import { Input, Switch } from '@/components/ui/misc'
import { config } from '@/config'
import type { Profile } from '@/data/repos'
import { strings } from '@/lib/strings'
import { cn } from '@/lib/utils'

const schema = z.object({
  name: z.string().check(z.trim(), z.minLength(1, strings.profiles.nameRequired), z.maxLength(20, strings.profiles.nameTooLong)),
  avatarColor: z.string(),
  isKids: z.boolean(),
})

export type ProfileFormValues = z.infer<typeof schema>

export function ProfileForm({
  initial,
  existingNames,
  onSubmit,
  onCancel,
  submitLabel,
  busy,
  serverError,
}: {
  initial?: Pick<Profile, 'name' | 'avatarColor' | 'isKids'>
  existingNames: string[]
  onSubmit: (v: ProfileFormValues) => void
  onCancel?: () => void
  submitLabel: string
  busy?: boolean
  serverError?: string | null
}) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(schema),
    defaultValues: initial ?? { name: '', avatarColor: config.avatarColors[existingNames.length % config.avatarColors.length]!, isKids: false },
  })
  const values = watch()

  const submit = handleSubmit((v) => {
    if (existingNames.some((n) => n.toLowerCase() === v.name.trim().toLowerCase())) {
      setError('name', { message: strings.profiles.nameTaken })
      return
    }
    onSubmit({ ...v, name: v.name.trim() })
  })

  const nameError = errors.name?.message ?? serverError ?? undefined

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <div className="flex justify-center">
        <Avatar profile={{ name: values.name || '?', avatarColor: values.avatarColor, isKids: values.isKids }} size="lg" />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="profile-name" className="text-sm font-medium">
          {strings.profiles.name}
        </label>
        <Input
          id="profile-name"
          autoFocus
          autoComplete="off"
          maxLength={30}
          placeholder={strings.profiles.namePlaceholder}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? 'profile-name-error' : undefined}
          {...register('name')}
        />
        {nameError && (
          <p id="profile-name-error" role="alert" className="text-sm text-danger">
            {nameError}
          </p>
        )}
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">{strings.profiles.color}</legend>
        <div className="flex flex-wrap gap-2">
          {config.avatarColors.map((c) => (
            <label key={c} className="relative cursor-pointer">
              <input
                type="radio"
                value={c}
                checked={values.avatarColor === c}
                onChange={() => setValue('avatarColor', c)}
                className="peer sr-only"
                aria-label={`Color ${c}`}
              />
              <span
                className={cn(
                  'flex size-10 items-center justify-center rounded-xl ring-offset-2 ring-offset-surface transition peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--focus)]',
                  values.avatarColor === c && 'ring-2 ring-text',
                )}
                style={{ background: c }}
              >
                {values.avatarColor === c && <Check className="size-5 text-[#141414]" aria-hidden />}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Switch
        id="profile-kids"
        checked={values.isKids}
        onCheckedChange={(v) => setValue('isKids', v)}
        label={strings.profiles.kids}
        description={strings.profiles.kidsHint}
      />
      <div className="flex justify-end gap-3">
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            {strings.common.cancel}
          </Button>
        )}
        <Button type="submit" loading={busy}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
