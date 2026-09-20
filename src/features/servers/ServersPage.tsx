import { useNavigate } from 'react-router'
import { KeyRound, Plus } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { BulkKeyInstallDialog } from '@/features/keys/BulkKeyInstallDialog'
import { useCan } from '@/features/auth/hooks'
import { ServerFormDialog } from './ServerFormDialog'
import { ServerList } from './ServerList'

export function ServersPage() {
  const navigate = useNavigate()
  const can = useCan()
  const add = can('servers:write') && (
    <ServerFormDialog
      onSaved={(s) => void navigate(`/servers/${s.id}`)}
      trigger={
        <Button>
          <Plus aria-hidden /> Novo servidor
        </Button>
      }
    />
  )
  return (
    <>
      <PageHeader
        eyebrow="Cadastro"
        title="Servidores"
        description="Cadastro dos servidores monitorados. As métricas ficam na Visão geral e na página de cada servidor."
        actions={
          <>
            {add}
            {can('keys:install') && (
              <BulkKeyInstallDialog
                trigger={
                  <Button variant="outline">
                    <KeyRound aria-hidden /> Instalar chave em massa
                  </Button>
                }
              />
            )}
          </>
        }
      />
      <section aria-label="Servidores cadastrados" className="panel rounded-xl p-5">
        <ServerList emptyAction={add || undefined} />
      </section>
    </>
  )
}
