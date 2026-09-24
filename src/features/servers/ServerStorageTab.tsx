import type { ServerDetail } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { SectionHead } from '@/components/SectionHead'
import { MetricBar } from '@/components/MetricBar'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useThresholds } from '@/hooks/useThresholds'
import { formatBytes, formatNumber } from '@/lib/format'

const rate = (v: number | null) => (v == null ? '—' : `${formatBytes(v)}/s`)
const ops = (v: number | null) => (v == null ? '—' : `${formatNumber(v)}/s`)

/**
 * Filesystems (space and inodes, per mount point) and physical disks
 * (throughput, per device) are listed apart: one disk can hold several
 * filesystems, so their numbers are never added together.
 */
export function ServerStorageTab({ d }: { d: ServerDetail }) {
  const { host } = useThresholds()
  return (
    <div className="space-y-6">
      <section aria-labelledby="fs-title" className="panel space-y-4 rounded-xl p-5">
        <SectionHead id="fs-title" eyebrow="Espaço e inodes" title="Sistemas de arquivos" />
        {d.filesystems.length === 0 ? (
          <EmptyState title="Nenhum sistema de arquivos coletado" description="Aparecem após a primeira coleta bem-sucedida." />
        ) : (
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {[...d.filesystems]
              .sort((a, b) => a.mount_point.localeCompare(b.mount_point))
              .map((f) => (
                <li key={f.mount_point} className="min-w-0 space-y-3 rounded-lg border p-4">
                  <div className="min-w-0">
                    <p className="truncate font-medium" title={f.mount_point}>
                      {f.mount_point}
                    </p>
                    <p className="truncate text-xs text-muted-foreground" title={`${f.device} (${f.fs_type})`}>
                      {f.device} · {f.fs_type}
                    </p>
                  </div>
                  <MetricBar
                    label="Espaço usado"
                    name={`Espaço usado em ${f.mount_point}`}
                    value={f.used_percent}
                    warning={host.disk.warning}
                    critical={host.disk.critical}
                    detail={`${formatBytes(f.avail_bytes)} livres de ${formatBytes(f.size_bytes)}`}
                  />
                  <MetricBar
                    label="Inodes usados"
                    name={`Inodes usados em ${f.mount_point}`}
                    value={f.inodes_percent}
                    warning={host.inodes.warning}
                    critical={host.inodes.critical}
                    detail={
                      f.inodes_total == null ? 'não informado' : `${formatNumber(f.inodes_used)} de ${formatNumber(f.inodes_total)}`
                    }
                  />
                </li>
              ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="disk-title" className="panel space-y-4 rounded-xl p-5">
        <SectionHead id="disk-title" eyebrow="Throughput" title="Discos físicos (I/O da última coleta)" />
        {d.disks.length === 0 ? (
          <EmptyState title="Sem dados de I/O" description="Aparecem a partir da segunda coleta, que permite calcular taxas." />
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dispositivo</TableHead>
                  <TableHead className="text-right">Leitura</TableHead>
                  <TableHead className="text-right">Escrita</TableHead>
                  <TableHead className="text-right">Leituras/s</TableHead>
                  <TableHead className="text-right">Escritas/s</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.disks.map((k) => (
                  <TableRow key={k.device}>
                    <TableCell className="font-medium">{k.device}</TableCell>
                    <TableCell className="num text-right">{rate(k.read_rate)}</TableCell>
                    <TableCell className="num text-right">{rate(k.write_rate)}</TableCell>
                    <TableCell className="num text-right">{ops(k.read_ops_rate)}</TableCell>
                    <TableCell className="num text-right">{ops(k.write_ops_rate)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  )
}
