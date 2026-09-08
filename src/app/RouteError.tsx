import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { Button } from '@/components/ui/button'

/** Friendly screen for unknown routes and render errors; no stack traces. */
export function RouteError() {
  const err = useRouteError()
  const notFound = isRouteErrorResponse(err) && err.status === 404
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold">{notFound ? 'Página não encontrada' : 'Algo deu errado'}</h1>
      <p className="text-muted-foreground">
        {notFound
          ? 'O endereço acessado não existe.'
          : 'Ocorreu um erro inesperado ao exibir esta página. Recarregue ou volte para a visão geral.'}
      </p>
      <div className="flex gap-2">
        <Button asChild>
          <Link to="/">Visão geral</Link>
        </Button>
        <Button variant="outline" onClick={() => window.location.reload()}>
          Recarregar
        </Button>
      </div>
    </main>
  )
}
