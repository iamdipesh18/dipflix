import { useState } from 'react'
import { Heart, Play, Plus } from 'lucide-react'
import { toast } from '@/lib/toast'
import { PosterCard, PosterCardSkeleton } from '@/components/PosterCard'
import { Row } from '@/components/Row'
import { EmptyState, ErrorState } from '@/components/states'
import { Button } from '@/components/ui/Button'
import { Badge, Chip } from '@/components/ui/Chip'
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog'
import { Drawer } from '@/components/ui/Drawer'
import { IconButton } from '@/components/ui/IconButton'
import { Select } from '@/components/ui/Select'
import { Input, ProgressBar, Skeleton, Switch, Tabs, TabsContent, TabsList, TabsTrigger, Tooltip } from '@/components/ui/misc'
import { useList } from '@/data/tmdb/hooks'
import { usePageMeta } from '@/lib/hooks'

/** Hidden page (/styleguide) showing every base component in the current theme. */
export default function StyleguidePage() {
  usePageMeta('Styleguide')
  const popular = useList('popularMovies')
  const [dialog, setDialog] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [chip, setChip] = useState(true)
  const [sw, setSw] = useState(true)
  const [sel, setSel] = useState('a')
  const sample = popular.data?.[0]

  return (
    <div className="flex flex-col gap-10 px-4 py-8 sm:px-6 lg:px-10">
      <h1 className="font-display text-4xl font-bold">Styleguide</h1>

      <Block title="Color tokens">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {['bg', 'surface', 'surface-2', 'text', 'muted', 'accent', 'accent-2', 'danger'].map((t) => (
            <div key={t} className="overflow-hidden rounded-xl border border-border">
              <div className="h-14" style={{ background: `var(--${t})` }} />
              <p className="p-2 font-mono text-xs">--{t}</p>
            </div>
          ))}
        </div>
      </Block>

      <Block title="Typography">
        {[48, 32, 24, 18, 16, 14, 12].map((s) => (
          <p key={s} style={{ fontSize: s }} className={s >= 24 ? 'font-display font-bold' : ''}>
            {s}px · The quick brown fox
          </p>
        ))}
      </Block>

      <Block title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button icon={<Play className="size-4 fill-current" />}>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
          <IconButton label="Add" icon={<Plus />} variant="solid" />
          <IconButton label="Like" icon={<Heart />} variant="accent" />
          <Tooltip content="Tooltip text">
            <Button variant="outline" size="sm">
              Hover for tooltip
            </Button>
          </Tooltip>
        </div>
      </Block>

      <Block title="Chips, badges, inputs">
        <div className="flex flex-wrap items-center gap-3">
          <Chip selected={chip} onClick={() => setChip((c) => !c)}>
            Toggle chip
          </Chip>
          <Chip>Plain chip</Chip>
          <Badge>Neutral</Badge>
          <Badge tone="accent">Accent</Badge>
          <Badge tone="teal">Teal</Badge>
          <Badge tone="outline">PG-13</Badge>
        </div>
        <div className="grid max-w-xl gap-4 sm:grid-cols-2">
          <Input placeholder="Text input" aria-label="Sample input" />
          <Select label="Sample select" value={sel} onValueChange={setSel} options={[{ value: 'a', label: 'Option A' }, { value: 'b', label: 'Option B' }]} />
        </div>
        <div className="max-w-md">
          <Switch id="sg-switch" checked={sw} onCheckedChange={setSw} label="Switch" description="With a description" />
        </div>
        <div className="max-w-md">
          <ProgressBar value={0.42} />
        </div>
        <Tabs defaultValue="one">
          <TabsList label="Sample tabs">
            <TabsTrigger value="one">One</TabsTrigger>
            <TabsTrigger value="two">Two</TabsTrigger>
          </TabsList>
          <TabsContent value="one" className="pt-3 text-sm text-muted">
            First tab
          </TabsContent>
          <TabsContent value="two" className="pt-3 text-sm text-muted">
            Second tab
          </TabsContent>
        </Tabs>
      </Block>

      <Block title="Overlays">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setDialog(true)}>
            Dialog
          </Button>
          <Button variant="secondary" onClick={() => setConfirm(true)}>
            Confirm
          </Button>
          <Button variant="secondary" onClick={() => setDrawer(true)}>
            Drawer
          </Button>
          <Button variant="secondary" onClick={() => toast.success('Saved', { description: 'A toast message' })}>
            Toast
          </Button>
        </div>
        <Dialog open={dialog} onOpenChange={setDialog} title="Dialog title" description="Focus is trapped; Escape closes.">
          <p>Dialog body.</p>
        </Dialog>
        <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Delete this?" body="This cannot be undone." confirmLabel="Delete" onConfirm={() => setConfirm(false)} />
        <Drawer open={drawer} onOpenChange={setDrawer} title="Drawer">
          <p className="text-muted">Drawer content.</p>
        </Drawer>
      </Block>

      <Block title="Cards and skeletons">
        <div className="grid max-w-3xl grid-cols-3 gap-4 sm:grid-cols-5">
          {sample ? <PosterCard item={sample} /> : <PosterCardSkeleton />}
          {sample ? <PosterCard item={{ ...sample, id: sample.id + 1, posterPath: null }} progress={0.6} subtitle="Placeholder + progress" /> : <PosterCardSkeleton />}
          <PosterCardSkeleton />
          <Skeleton className="aspect-[3/4]" />
        </div>
      </Block>

      <div className="-mx-4 sm:-mx-6 lg:-mx-10">
        <Row title="Row with live data" items={popular.data} isLoading={popular.isLoading} error={popular.error} onRetry={() => popular.refetch()} />
      </div>

      <Block title="States">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-border">
            <EmptyState illustration title="Empty state" body="With a next action." action={<Button size="sm">Do something</Button>} />
          </div>
          <div className="rounded-2xl border border-border">
            <ErrorState onRetry={() => toast('Retry')} />
          </div>
        </div>
        <ErrorState compact onRetry={() => toast('Retry')} />
      </Block>
    </div>
  )
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-4">
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {children}
    </section>
  )
}
