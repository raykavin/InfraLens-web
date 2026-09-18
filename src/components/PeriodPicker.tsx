import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toLocalInput, type PeriodRange, type usePeriod } from '@/hooks/usePeriod'
import { Button } from '@/components/ui/button'

type Props = { period: ReturnType<typeof usePeriod>; idPrefix: string }

/** Preset windows plus a custom range applied on demand (not on every keystroke). */
export function PeriodPicker({ period, idPrefix }: Props) {
  const [from, setFrom] = useState(() => toLocalInput(period.from.getTime() || Date.now() - 86400e3))
  const [to, setTo] = useState(() => toLocalInput(period.to.getTime() || Date.now()))
  const f = new Date(from)
  const t = new Date(to)
  const valid = !Number.isNaN(f.getTime()) && !Number.isNaN(t.getTime()) && f < t
  return (
    <div className="flex flex-col gap-3">
      <Tabs value={period.range} onValueChange={(v) => period.setRange(v as PeriodRange)}>
        <TabsList aria-label="Período">
          <TabsTrigger value="1h">1 h</TabsTrigger>
          <TabsTrigger value="24h">24 h</TabsTrigger>
          <TabsTrigger value="7d">7 dias</TabsTrigger>
          <TabsTrigger value="custom">Personalizado</TabsTrigger>
        </TabsList>
      </Tabs>
      {period.range === 'custom' && (
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault()
            if (valid) period.setCustom(f, t)
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-from`}>De</Label>
            <Input id={`${idPrefix}-from`} type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-to`}>Até</Label>
            <Input id={`${idPrefix}-to`} type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <Button type="submit" variant="outline" disabled={!valid}>
            Aplicar
          </Button>
          {!valid && (
            <p role="alert" className="text-sm text-destructive">
              O início deve ser anterior ao fim.
            </p>
          )}
        </form>
      )}
    </div>
  )
}
