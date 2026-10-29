import { PageHeader } from '@/components/PageHeader'
import { ContainerList } from './ContainerList'

export function ContainersPage() {
  return (
    <>
      <PageHeader
        eyebrow="Docker"
        title="Containers"
        description="Containers Docker dos servidores com monitoramento Docker ativo. Somente observação: nada é iniciado, parado ou alterado."
      />
      <ContainerList />
    </>
  )
}
