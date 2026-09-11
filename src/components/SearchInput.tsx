import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'

type Props = { value: string; onChange: (value: string) => void; label: string; placeholder?: string }

/** Search box that commits after the user pauses typing (300 ms). */
export function SearchInput({ value, onChange, label, placeholder }: Props) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])
  useEffect(() => {
    if (text === value) return
    const t = setTimeout(() => onChange(text.trim()), 300)
    return () => clearTimeout(t)
  }, [text, value, onChange])
  return (
    <div className="relative w-full sm:max-w-md sm:min-w-56 sm:flex-1">
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        aria-label={label}
        placeholder={placeholder ?? label}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={200}
        className="pl-8"
      />
    </div>
  )
}
