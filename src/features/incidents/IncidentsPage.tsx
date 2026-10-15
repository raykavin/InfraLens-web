import { PageHeader } from '@/components/PageHeader'
import { IncidentsTable } from './IncidentsTable'

export function IncidentsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Disponibilidade"
        title="Incidentes"
        description="Um incidente começa na primeira falha de uma sequência confirmada por falhas consecutivas e termina após coletas bem-sucedidas consecutivas. Consulte o manual para a metodologia completa."
      />
      <section aria-label="Lista de incidentes" className="panel rounded-xl p-5">
        <IncidentsTable />
      </section>
    </>
  )
}
