import { useId, useRef, useState, type FormEvent } from 'react'
import { RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, errorMessage } from '@/api/client'
import type { SettingField, Settings, SettingsRequest } from '@/api/types'
import { SectionHead } from '@/components/SectionHead'
import { SegmentedControl } from '@/components/SegmentedControl'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { check, display, fieldMeta, fromInput, groups, spokenUnit, toInput, type FieldMeta } from './fields'

type Props = {
  settings: Settings
  /** What a field follows without an override, e.g. "padrão do arquivo" or "valor global". */
  inherited: string
  /** Badge of a field with its own value, e.g. "Alterado" or "Exceção". */
  own: string
  canEdit: boolean
  /** Server exceptions: warning and critical are saved and restored together, without group sections. */
  pairs?: boolean
  save: (req: SettingsRequest) => Promise<unknown>
}

/**
 * What was typed since editing started: the version it is based on, the
 * starting and current texts, and the fields restored to the inherited value
 * (their own value is removed on save).
 */
type Draft = { base: string | null; initial: Record<string, string>; values: Record<string, string>; restored: string[] }

/** The version of a scope never saved: the save is refused if someone else saves there first. */
const NEVER_SAVED = '0001-01-01T00:00:00Z'

const inputId = (key: string) => `setting-${key.replaceAll('.', '-')}`
const twin = (key: string) => (key.endsWith('.warning') ? key.replace(/warning$/, 'critical') : key.replace(/critical$/, 'warning'))
// Only fields with metadata are rendered (see `fields` below), so the lookup can't miss.
const meta = (f: SettingField) => fieldMeta[f.key] as FieldMeta
/** What a field shows: its own saved value, else the inherited one (normally the value in use). */
const shown = (f: SettingField) => toInput(meta(f), f.override ?? f.inherited)
const focusLater = (target: () => HTMLElement | null) => requestAnimationFrame(() => target()?.focus())
/** Focuses a field: its input, or the selected option of a choice. */
const focusField = (key: string) =>
  focusLater(() => {
    const el = document.getElementById(inputId(key))
    return el?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? el
  })

/**
 * The overrides to save. Untouched fields keep their own value (even one that
 * now equals the inherited value: a server pair keeps both levels), a typed
 * value equal to the inherited one inherits again, restored fields inherit,
 * and fields this form doesn't edit or doesn't show are sent back as they are.
 */
function overrides(all: SettingField[], d: Draft, pairs: boolean, hidden: (f: SettingField) => boolean): Record<string, number | null> {
  const out: Record<string, number | null> = {}
  for (const f of all) {
    const m = fieldMeta[f.key]
    if (!m || hidden(f)) {
      out[f.key] = f.override
    } else if (d.restored.includes(f.key)) {
      out[f.key] = null
    } else {
      const edited = d.values[f.key] !== d.initial[f.key]
      const x = edited ? fromInput(m, d.values[f.key]) : f.override
      out[f.key] = x === null || (edited && x === f.inherited) ? null : x
    }
  }
  if (pairs) {
    // A pair is saved whole: a level without its own value takes the one shown.
    for (const f of all) {
      const m = fieldMeta[f.key]
      if (m && out[f.key] === null && out[twin(f.key)] != null) out[f.key] = fromInput(m, d.values[f.key])
    }
  }
  return out
}

function Field(props: {
  f: SettingField
  value: string
  /** Has its own saved value that wasn't edited (it may equal the inherited one: a server pair keeps both levels). */
  stored: boolean
  error?: string
  inherited: string
  own: string
  canEdit: boolean
  pairs: boolean
  /** The typed value of another field of the form. */
  get: (key: string) => string | undefined
  onChange: (v: string) => void
  onRestore: () => void
}) {
  const { f, value, error, inherited, own, canEdit } = props
  const m = meta(f)
  const id = inputId(f.key)
  const custom = props.stored || value !== toInput(m, f.inherited)
  const target = props.pairs ? `${m.label.split(':')[0]} (alerta e crítico)` : m.label
  const described = [error && `${id}-error`, m.unit && `${id}-unit`, `${id}-hint`].filter(Boolean).join(' ')
  const hint = [m.choices?.[value === '1' ? 1 : 0].hint, typeof m.hint === 'function' ? m.hint(props.get) : m.hint].filter(Boolean)
  return (
    <div className={cn('min-w-0 space-y-1.5', m.wide && 'sm:col-span-2 xl:col-span-4')}>
      {m.choices ? (
        <p id={`${id}-label`} className="text-sm leading-snug font-medium">
          {m.label}
        </p>
      ) : (
        <Label htmlFor={id} className="leading-snug">
          {m.label}
        </Label>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {m.choices ? (
          <SegmentedControl
            id={id}
            label={m.label}
            labelledBy={`${id}-label`}
            describedBy={described}
            value={value === '1' ? '1' : '0'}
            options={[
              { value: '0', label: m.choices[0].label },
              { value: '1', label: m.choices[1].label },
            ]}
            onChange={props.onChange}
            disabled={!canEdit}
          />
        ) : m.flag ? (
          <Switch
            id={id}
            name={f.key}
            checked={value === '1'}
            disabled={!canEdit}
            onCheckedChange={(on) => props.onChange(on ? '1' : '0')}
            aria-invalid={error ? true : undefined}
            aria-describedby={described}
            className="scroll-mb-28"
          />
        ) : (
          <Input
            id={id}
            name={f.key}
            type="number"
            inputMode={m.integer ? 'numeric' : 'decimal'}
            step={m.integer ? 1 : 'any'}
            min={m.min}
            max={m.max}
            value={value}
            readOnly={!canEdit}
            onChange={(e) => props.onChange(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={described}
            // scroll-mb keeps a focused field clear of the sticky action bar.
            className="w-28 scroll-mb-28 tabular-nums read-only:cursor-default read-only:bg-transparent"
          />
        )}
        {m.unit && (
          <span id={`${id}-unit`} className="text-sm text-muted-foreground">
            <span aria-hidden>{m.unit}</span>
            <span className="sr-only">{spokenUnit(m.unit)}</span>
          </span>
        )}
        {canEdit && custom && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="scroll-mb-28"
            onClick={props.onRestore}
            aria-label={`Usar o ${inherited} em ${target}`}
            title={`Usar o ${inherited}`}
          >
            <RotateCcw aria-hidden />
          </Button>
        )}
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {custom && <span className="font-medium text-foreground">{own} · </span>}
        {inherited[0].toUpperCase() + inherited.slice(1)}: {display(m, f.inherited)}
        {hint.map((h) => (
          <span key={h} className="block">
            {h}
          </span>
        ))}
      </p>
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

/**
 * Edits a set of operational settings. Edits are kept while the data
 * refreshes; a save carries the version they started from, so a change saved
 * by someone else in the meantime is refused instead of undone.
 */
export function SettingsForm({ settings, inherited, own, canEdit, pairs = false, save }: Props) {
  const fields = settings.fields.filter((f) => fieldMeta[f.key])
  const [draft, setDraft] = useState<Draft | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [refused, setRefused] = useState(false)
  const [saving, setSaving] = useState(false)
  const uid = useId()
  const status = useRef<HTMLParagraphElement>(null)

  const current = () => Object.fromEntries(fields.map((f) => [f.key, shown(f)]))
  const valueOf = (f: SettingField) => draft?.values[f.key] ?? shown(f)
  const get = (key: string) => {
    const f = fields.find((x) => x.key === key)
    return f && valueOf(f)
  }
  // A field that depends on another one (the persistent connection's) is out of the form, and of the save, while hidden.
  const hidden = (f: SettingField) => {
    const w = fieldMeta[f.key]?.showWhen
    return w !== undefined && get(w.key) !== undefined && get(w.key) !== w.value
  }
  const changed = draft
    ? fields.filter(
        (f) => !hidden(f) && (draft.values[f.key] !== draft.initial[f.key] || (draft.restored.includes(f.key) && f.override !== null)),
      )
    : []
  // During a save, the refresh its own change triggers may arrive before the response.
  const outdated = refused || (!saving && draft !== null && settings.updated_at !== draft.base)
  useUnsavedChanges(changed.length > 0)

  const edit = (patch: Record<string, string>, restored: string[] = []) => {
    const keys = Object.keys(patch)
    setDraft((d) => {
      const start = d ?? { base: settings.updated_at, initial: current(), values: current(), restored: [] }
      return { ...start, values: { ...start.values, ...patch }, restored: [...start.restored.filter((k) => !keys.includes(k)), ...restored] }
    })
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !keys.includes(k))))
  }
  const restore = (f: SettingField) => {
    const keys = pairs ? [f.key, twin(f.key)] : [f.key]
    const targets = fields.filter((x) => keys.includes(x.key))
    edit(Object.fromEntries(targets.map((x) => [x.key, toInput(meta(x), x.inherited)])), targets.map((x) => x.key))
    focusField(f.key) // the restore button goes away
  }
  const reset = () => {
    setDraft(null)
    setErrors({})
    setRefused(false)
  }
  const showErrors = (e: Record<string, string>) => {
    setErrors(e)
    const first = fields.find((f) => e[f.key])
    if (first) focusField(first.key)
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    if (!draft || changed.length === 0 || saving || outdated) return
    const invalid: Record<string, string> = {}
    for (const f of changed) {
      const msg = draft.restored.includes(f.key) ? undefined : check(meta(f), draft.values[f.key])
      if (msg) invalid[f.key] = msg
    }
    if (Object.keys(invalid).length) return showErrors(invalid)
    setSaving(true)
    try {
      await save({ overrides: overrides(settings.fields, draft, pairs, hidden), expected_updated_at: draft.base ?? NEVER_SAVED })
      reset()
      toast.success('Alterações salvas; valem sem reiniciar a API.')
      focusLater(() => status.current)
    } catch (err) {
      if (err instanceof ApiError && err.hasCode('ERR_SETTINGS_CHANGED')) {
        setRefused(true)
        focusLater(() => document.getElementById(`${uid}-discard`))
      } else if (err instanceof ApiError && Object.keys(err.fieldErrors()).length) showErrors(err.fieldErrors())
      else toast.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const grid = (fs: SettingField[]) => (
    <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
      {fs
        .filter((f) => !hidden(f))
        .map((f) => (
          <Field
            key={f.key}
            f={f}
            value={valueOf(f)}
            stored={f.override !== null && (!draft || (!draft.restored.includes(f.key) && draft.values[f.key] === draft.initial[f.key]))}
            error={errors[f.key]}
            inherited={inherited}
            own={own}
            canEdit={canEdit}
            pairs={pairs}
            get={get}
            onChange={(v) => edit({ [f.key]: v })}
            onRestore={() => restore(f)}
          />
        ))}
    </div>
  )

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="space-y-4">
      {outdated && (
        <Alert variant="destructive">
          <AlertTitle>Alterado por outra pessoa enquanto você editava</AlertTitle>
          <AlertDescription>
            <p>
              {settings.updated_by || 'Alguém'} salvou em {formatDateTime(settings.updated_at)}. Para não desfazer essa alteração, as suas não
              serão salvas: descarte-as para ver os valores atuais e aplique-as de novo.
            </p>
            <Button
              id={`${uid}-discard`}
              type="button"
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={() => {
                reset()
                focusField(fields[0]?.key ?? '')
              }}
            >
              Descartar minhas alterações
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {pairs
        ? grid(fields)
        : groups.map((g) => {
            const fs = fields.filter((f) => meta(f).group === g.id)
            if (fs.length === 0) return null
            return (
              <section key={g.id} aria-labelledby={`settings-${g.id}`} className="panel space-y-4 rounded-xl p-5">
                <SectionHead id={`settings-${g.id}`} title={g.title} />
                {grid(fs)}
              </section>
            )
          })}
      {canEdit ? (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 border-t py-3',
            // The long global form keeps its actions in view; the short embedded one sits inside a panel.
            !pairs && 'sticky bottom-0 z-10 bg-background',
          )}
        >
          <p ref={status} tabIndex={-1} className={cn('text-sm outline-none', outdated ? 'font-medium text-destructive' : 'text-muted-foreground')} aria-live="polite">
            {outdated
              ? 'Alterado por outra pessoa enquanto você editava.'
              : changed.length === 0
                ? 'Nenhuma alteração.'
                : changed.length === 1
                  ? '1 alteração não salva.'
                  : `${changed.length} alterações não salvas.`}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                reset()
                focusLater(() => status.current)
              }}
              disabled={!draft || saving}
            >
              Descartar
            </Button>
            <Button type="submit" disabled={changed.length === 0 || saving || outdated}>
              {saving ? 'Salvando…' : 'Salvar alterações'}
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Somente leitura: seu perfil não permite alterar estes valores.</p>
      )}
    </form>
  )
}
