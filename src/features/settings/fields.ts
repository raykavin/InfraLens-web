// How each operational setting is edited. Keys mirror the backend
// (internal/domain/settings, Fields); the API sends durations in seconds.

export const groups = [
  { id: 'collection', title: 'Coleta de servidores' },
  { id: 'incidents', title: 'Critérios de incidentes' },
  { id: 'alerts', title: 'Limites de alerta dos servidores' },
  { id: 'docker', title: 'Coleta Docker' },
  { id: 'docker_alerts', title: 'Alertas de containers' },
  { id: 'retention', title: 'Retenção' },
  { id: 'notifications', title: 'Notificações' },
] as const

export type GroupId = (typeof groups)[number]['id']

export type FieldMeta = {
  label: string
  group: GroupId
  /** API value ÷ factor = the value typed (e.g. 86400 for days). */
  factor: number
  unit: string
  /** Bounds of the typed value, checked before saving (the API checks them again). */
  min: number
  max: number
  integer?: boolean
  /** On (1) or off (0), edited with a switch. */
  flag?: boolean
  /** A flag edited as a choice between two named options: off (0), then on (1). */
  choices?: readonly [Choice, Choice]
  /** Shown, and saved, only while another field has this value in the form. */
  showWhen?: { key: string; value: string }
  /** Takes a whole row of its section. */
  wide?: boolean
  /** Static, or written from the form's current values (`get` returns a field's typed value). */
  hint?: string | ((get: (key: string) => string | undefined) => string)
}

export type Choice = { label: string; hint: string }

const PERSISTENT = 'monitoring.persistent_connections'
const whenPersistent = { key: PERSISTENT, value: '1' }

const seconds = (label: string, group: GroupId, max: number, min = 1, hint?: FieldMeta['hint']): FieldMeta => ({
  label,
  group,
  factor: 1,
  unit: 's',
  min,
  max,
  integer: true,
  hint,
})
const minutes = (label: string, group: GroupId, max: number): FieldMeta => ({ label, group, factor: 60, unit: 'min', min: 1, max, integer: true })
const days = (label: string, hint?: string): FieldMeta => ({
  label,
  group: 'retention',
  factor: 86400,
  unit: 'dias',
  min: 1,
  max: 3650,
  integer: true,
  hint,
})
const count = (label: string, group: GroupId, max = 100): FieldMeta => ({ label, group, factor: 1, unit: '', min: 1, max, integer: true })
// The API also wants alert levels above the hysteresis; that rule spans fields and is checked there.
const percent = (label: string, group: GroupId): FieldMeta => ({ label, group, factor: 1, unit: '%', min: 1, max: 100 })

function pair(prefix: string, name: string, make: (label: string) => FieldMeta): Record<string, FieldMeta> {
  return { [`${prefix}.warning`]: make(`${name}: alerta`), [`${prefix}.critical`]: make(`${name}: crítico`) }
}

export const fieldMeta: Record<string, FieldMeta> = {
  [PERSISTENT]: {
    label: 'Conexão SSH das coletas',
    group: 'collection',
    factor: 1,
    unit: '',
    min: 0,
    max: 1,
    integer: true,
    flag: true,
    wide: true,
    choices: [
      {
        label: 'Uma por coleta',
        hint: 'Cada coleta abre uma conexão, faz o login, coleta e fecha. Nada fica aberto entre as coletas.',
      },
      {
        label: 'Persistente',
        hint: 'Cada servidor mantém uma conexão aberta entre as coletas, usada também pela coleta Docker: sem um login a cada coleta. Se ela cair, é refeita na coleta seguinte.',
      },
    ],
  },
  'monitoring.collect_interval': seconds('Intervalo de coleta', 'collection', 86400, 5, (get) =>
    get(PERSISTENT) === '1'
      ? 'Maior que o tempo limite de comando, para duas coletas do mesmo servidor nunca se sobreporem.'
      : 'Maior que a soma dos tempos limite, para duas coletas do mesmo servidor nunca se sobreporem.',
  ),
  'monitoring.connect_timeout': seconds('Tempo limite de conexão', 'collection', 600, 1, (get) =>
    get(PERSISTENT) === '1' ? 'Vale ao abrir ou refazer a conexão e para a resposta de cada verificação.' : '',
  ),
  'monitoring.command_timeout': seconds('Tempo limite de comando', 'collection', 600),
  'monitoring.max_concurrent': count('Coletas simultâneas', 'collection', 1000),
  'monitoring.keepalive_interval': {
    ...seconds(
      'Verificar a conexão aberta a cada',
      'collection',
      600,
      5,
      'Sem resposta dentro do tempo limite de conexão, ela é fechada e refeita na coleta seguinte. Também evita que firewalls derrubem a conexão ociosa.',
    ),
    showWhen: whenPersistent,
  },
  'monitoring.connection_max_age': {
    ...minutes('Renovar a conexão a cada', 'collection', 1440),
    showWhen: whenPersistent,
    hint: 'Depois desse tempo, a conexão é trocada por um novo login: uma chave removida do servidor deixa de valer também para a conexão aberta.',
  },
  'monitoring.confirm_failures': count('Falhas seguidas para abrir incidente', 'incidents'),
  'monitoring.recovery_successes': count('Sucessos seguidos para encerrar incidente', 'incidents'),
  ...pair('alerts.cpu', 'CPU', (l) => percent(l, 'alerts')),
  ...pair('alerts.memory', 'Memória', (l) => percent(l, 'alerts')),
  ...pair('alerts.swap', 'Swap', (l) => percent(l, 'alerts')),
  ...pair('alerts.disk', 'Disco', (l) => percent(l, 'alerts')),
  ...pair('alerts.inodes', 'Inodes', (l) => percent(l, 'alerts')),
  'alerts.hysteresis': {
    label: 'Histerese',
    group: 'alerts',
    factor: 1,
    unit: 'pontos',
    min: 0,
    max: 49.9, // the API wants it below 50
    hint: 'Um alerta só se encerra quando o valor cai essa quantidade abaixo do limite; os níveis de alerta precisam ficar acima dela.',
  },
  'alerts.min_consecutive': count('Leituras seguidas para alertar', 'alerts'),
  'alerts.partial_collections': count('Coletas parciais seguidas para alertar', 'alerts'),
  'docker.collect_interval': seconds('Intervalo da coleta Docker', 'docker', 86400, 10, 'Maior que o tempo limite da coleta.'),
  'docker.command_timeout': seconds('Tempo limite da coleta', 'docker', 600),
  'docker.max_concurrent': count('Coletas Docker simultâneas', 'docker', 1000),
  'docker.confirm_failures': count('Falhas seguidas para alertar sobre a coleta', 'docker'),
  ...pair('docker.alerts.cpu', 'CPU do container', (l) => percent(l, 'docker_alerts')),
  ...pair('docker.alerts.memory', 'Memória do container', (l) => percent(l, 'docker_alerts')),
  ...pair('docker.alerts.restarts', 'Reinícios na janela', (l) => count(l, 'docker_alerts', 1000)),
  'docker.alerts.restart_window': minutes('Janela de reinícios', 'docker_alerts', 10080),
  'docker.alerts.unhealthy': {
    label: 'Alertar quando o health check falhar',
    group: 'docker_alerts',
    factor: 1,
    unit: '',
    min: 0,
    max: 1,
    integer: true,
    flag: true,
    hint: 'Cada container pode decidir diferente nas suas preferências. Desligado, um container unhealthy continua aparecendo como unhealthy.',
  },
  'retention.metrics': days('Métricas'),
  'retention.events': days('Incidentes, alertas e auditoria encerrados', 'Incidentes e alertas abertos nunca são removidos.'),
  'retention.deliveries': days('Entregas de notificações concluídas', 'As tentativas são removidas junto. Entregas pendentes e as de alertas ainda abertos nunca são removidas.'),
  'retention.cleanup_interval': minutes('Limpeza a cada', 'retention', 1440),
  'notifications.webhook_max_timeout': seconds('Tempo limite máximo dos webhooks', 'notifications', 60),
  'notifications.max_attempts': count('Tentativas máximas por entrega', 'notifications', 20),
}

const round = (x: number) => Math.round(x * 1e4) / 1e4

/** The API value as typed in the form. */
export const toInput = (m: FieldMeta, value: number) => String(round(value / m.factor))

/** The typed value as the API takes it (durations in whole seconds). */
export const fromInput = (m: FieldMeta, text: string) => (m.factor === 1 ? Number(text) : Math.round(Number(text) * m.factor))

const spoken: Record<string, string> = { s: 'segundos', min: 'minutos', '%': 'por cento' }

/** The unit as a screen reader should say it ("s" would be read letter by letter). */
export const spokenUnit = (unit: string) => spoken[unit] ?? unit

/** The value with its unit, for hints ("60 s", "30 dias", "ligado"). */
export const display = (m: FieldMeta, value: number) =>
  m.flag
    ? m.choices
      ? m.choices[value === 1 ? 1 : 0].label
      : value === 1
        ? 'ligado'
        : 'desligado'
    : `${round(value / m.factor).toLocaleString('pt-BR')}${m.unit === '%' ? '%' : m.unit ? ` ${m.unit}` : ''}`

/** Why a typed value can't be saved, if it can't. */
export function check(m: FieldMeta, text: string): string | undefined {
  if (text.trim() === '') return 'Informe um valor'
  const x = Number(text)
  if (!Number.isFinite(x)) return 'Informe um número'
  if (m.integer && !Number.isInteger(x)) return 'Use um número inteiro'
  if (x < m.min || x > m.max) return `Use de ${m.min.toLocaleString('pt-BR')} a ${display(m, m.max * m.factor)}`
  return undefined
}
