/** What the view does not see yet: said on screen, so no gap passes for health. */
const gaps = [
  'Resultado por destino de webhook e latência dos provedores (só o resultado das entregas é contado).',
  'Descartes e atrasos das atualizações ao vivo (SSE).',
  'Tempo das consultas ao banco (só o ping é medido).',
  'Duração da retenção e da limpeza de sessões.',
  'Janelas de manutenção: a plataforma não tem esse conceito; servidores pausados aparecem como desativados.',
  'Histórico das requisições: contado em memória, recomeça quando a API reinicia.',
  'Provedores de IA e workflows: não existem nesta plataforma.',
]

export function CoverageNote() {
  return (
    <details className="panel rounded-xl p-4 text-sm">
      <summary className="cursor-pointer font-medium">Cobertura do monitoramento</summary>
      <p className="mt-2 text-muted-foreground">Ainda sem instrumentação no backend:</p>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
        {gaps.map((g) => (
          <li key={g}>{g}</li>
        ))}
      </ul>
    </details>
  )
}
