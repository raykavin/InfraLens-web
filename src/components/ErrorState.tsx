import { CircleX, RotateCw } from 'lucide-react'
import { errorMessage } from '@/api/client'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

type Props = { error: unknown; onRetry?: () => void; title?: string }

export function ErrorState({ error, onRetry, title = 'Não foi possível carregar os dados' }: Props) {
  return (
    <Alert variant="destructive" role="alert">
      <CircleX aria-hidden />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-2">
        <span>{errorMessage(error)}</span>
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RotateCw aria-hidden /> Tentar novamente
          </Button>
        )}
      </AlertDescription>
    </Alert>
  )
}
