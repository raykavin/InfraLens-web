import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// The type scale in index.css adds font sizes tailwind-merge doesn't know
// (2xs, md, metric, hero); unregistered, "text-metric" reads as a colour and is
// dropped when a colour class such as "text-status-critical" follows it.
const twMerge = extendTailwindMerge({ extend: { theme: { text: ['2xs', 'md', 'metric', 'hero'] } } })

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
