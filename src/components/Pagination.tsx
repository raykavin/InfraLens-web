import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

type Props = {
  page: number
  totalPages: number
  total: number
  onPage: (page: number) => void
}

export function Pagination({ page, totalPages, total, onPage }: Props) {
  if (total === 0) return null
  return (
    <nav aria-label="Paginação" className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span className="text-muted-foreground">
        {total} {total === 1 ? 'registro' : 'registros'} · página {page} de {Math.max(totalPages, 1)}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft aria-hidden /> Anterior
        </Button>
        <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
          Próxima <ChevronRight aria-hidden />
        </Button>
      </div>
    </nav>
  )
}
