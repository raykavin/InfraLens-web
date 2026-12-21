// Portuguese labels for backend codes. Unknown codes fall back to the code.
import type { Availability, DeliveryChannel, DeliveryStatus, Permission, PlatformState } from '@/api/types'

export const availabilityLabel: Record<Availability, string> = {
  pending: 'Pendente',
  up: 'Disponível',
  degraded: 'Degradado',
  unreachable: 'Indisponível',
  auth_error: 'Erro de autenticação/configuração',
  disabled: 'Desativado',
}

const errorCategoryLabels: Record<string, string> = {
  timeout: 'Tempo esgotado',
  connection_refused: 'Conexão recusada',
  dns_error: 'Falha de DNS',
  network_unreachable: 'Rede inacessível',
  handshake_failed: 'Falha no handshake SSH',
  auth_failed: 'Autenticação recusada',
  host_key_unknown: 'Identidade do host não confirmada',
  host_key_mismatch: 'Identidade do host divergente',
  no_credential: 'Sem credencial associada',
  credential_disabled: 'Credencial desativada',
  command_failed: 'Falha ao executar a coleta',
  parse_error: 'Resposta não reconhecida',
  canceled: 'Cancelado',
  docker_not_installed: 'Docker não encontrado',
  docker_permission_denied: 'Sem permissão no Docker',
  docker_daemon_unavailable: 'Daemon Docker parado ou inacessível',
  docker_api_error: 'Erro na API do Docker',
  unknown: 'Erro desconhecido',
}

export function errorCategoryLabel(code: string): string {
  return code ? (errorCategoryLabels[code] ?? code) : '—'
}

const alertKindLabels: Record<string, string> = {
  cpu: 'CPU',
  memory: 'Memória',
  swap: 'Swap',
  disk: 'Disco',
  inodes: 'Inodes',
  unavailable: 'Indisponibilidade',
  collection_failure: 'Falhas de coleta',
  container_cpu: 'CPU do container',
  container_memory: 'Memória do container',
  container_unhealthy: 'Container unhealthy',
  container_restarts: 'Reinícios frequentes',
  container_stopped: 'Container parado',
  docker_collection: 'Falhas na coleta Docker',
}

export const alertKinds = Object.keys(alertKindLabels)

export function alertKindLabel(kind: string): string {
  return alertKindLabels[kind] ?? kind
}

export const severityLabel = { warning: 'Alerta', critical: 'Crítico' } as const

const resolutionLabels: Record<string, string> = {
  recovered: 'Recuperado',
  monitoring_stopped: 'Monitoramento interrompido',
}

export function resolutionLabel(code: string): string {
  return code ? (resolutionLabels[code] ?? code) : '—'
}

const alertEventLabels: Record<string, string> = {
  opened: 'Aberto',
  escalated: 'Agravado',
  lowered: 'Atenuado',
  resolved: 'Resolvido',
}

export function alertEventLabel(code: string): string {
  return alertEventLabels[code] ?? code
}

const stepLabels: Record<string, string> = {
  verify_host_identity: 'Verificar identidade do host',
  install_public_key: 'Instalar chave em authorized_keys',
  verify_new_key: 'Testar nova conexão com a chave',
  rollback: 'Desfazer instalação',
  update_association: 'Atualizar associação',
  remove_public_key: 'Remover chave de authorized_keys',
}

export function stepLabel(code: string): string {
  return stepLabels[code] ?? code
}

const skipReasonLabels: Record<string, string> = {
  server_not_found: 'Servidor não encontrado',
  server_archived: 'Servidor arquivado',
  host_key_not_trusted: 'Identidade do host não confirmada',
  invalid_remote_user: 'Usuário remoto inválido',
}

export function skipReasonLabel(code: string): string {
  return skipReasonLabels[code] ?? code
}

const groupLabels: Record<string, string> = {
  cpu: 'CPU',
  load: 'Carga',
  memory: 'Memória',
  swap: 'Swap',
  filesystems: 'Sistemas de arquivos',
  inodes: 'Inodes',
  system: 'Sistema',
  uptime: 'Uptime',
}

export function groupLabel(code: string): string {
  return groupLabels[code] ?? code
}

const auditOperationLabels: Record<string, string> = {
  'server.create': 'Servidor cadastrado',
  'server.update': 'Servidor editado',
  'server.monitoring.enable': 'Monitoramento ativado',
  'server.monitoring.disable': 'Monitoramento desativado',
  'server.archive': 'Servidor arquivado',
  'server.restore': 'Servidor restaurado',
  'server.host_key.scan': 'Identidade do host verificada',
  'server.host_key.trust': 'Identidade do host confirmada',
  'server.test_connection': 'Teste de conexão',
  'credential.generate': 'Par de chaves gerado',
  'credential.import': 'Chave importada',
  'credential.update': 'Credencial editada',
  'credential.enable': 'Credencial ativada',
  'credential.disable': 'Credencial desativada',
  'credential.delete': 'Credencial removida',
  'credential.rotate': 'Rotação de credencial',
  'key.install': 'Chave instalada em servidor',
  'key.remove': 'Chave removida de servidor',
  'server.docker.enable': 'Monitoramento Docker ativado',
  'server.docker.disable': 'Monitoramento Docker desativado',
  'container.policy.update': 'Preferências de container alteradas',
  'settings.update': 'Configurações gerais alteradas',
  'server.settings.update': 'Exceções do servidor alteradas',
  'webhook.create': 'Webhook criado',
  'webhook.update': 'Webhook editado',
  'webhook.delete': 'Webhook removido',
  'webhook.test': 'Teste de webhook',
  'push.subscribe': 'Notificações push ativadas em um navegador',
  'push.unsubscribe': 'Navegador revogado das notificações push',
  'push.test': 'Teste de notificação push',
  'notification_rule.create': 'Regra de notificação criada',
  'notification_rule.update': 'Regra de notificação editada',
  'notification_rule.delete': 'Regra de notificação removida',
  'auth.setup': 'Primeiro acesso: administrador criado',
  'auth.password.change': 'Senha alterada pelo próprio usuário',
  'user.create': 'Usuário criado',
  'user.update': 'Usuário editado',
  'user.password.reset': 'Senha de usuário redefinida',
}

export function auditOperationLabel(code: string): string {
  return auditOperationLabels[code] ?? code
}

/** Outcome of one webhook or push send (backend port.SendOutcome). */
export const sendOutcomeLabel: Record<string, string> = {
  accepted: 'Aceito pelo destino',
  failed: 'Falhou (erro temporário)',
  rejected: 'Recusado',
  blocked: 'Bloqueado pela política de rede',
}

// The sender's short reasons (backend adapter/outbound/egress, webhook and fcm; the VAPID ones are from the former Web Push, still in older deliveries).
const sendErrors: [RegExp, string][] = [
  [/^destination address not allowed by the network policy$/, 'Endereço de destino não permitido pela política de rede'],
  [/^timed out$/, 'Tempo limite esgotado'],
  [/^cancelled$/, 'Cancelado'],
  [/^host name not resolved$/, 'Nome do host não encontrado'],
  [/^TLS certificate not trusted$/, 'Certificado TLS não confiável'],
  [/^connection refused$/, 'Conexão recusada'],
  [/^connection failed$/, 'Falha de conexão'],
  [/^invalid URL$/, 'URL inválida'],
  [/^invalid push endpoint$/, 'Endereço de push inválido'],
  [/^invalid VAPID key$/, 'Chave VAPID inválida'],
  [/^push payload too large$/, 'Notificação grande demais para o serviço de push'],
  [/^invalid push subscription keys$/, 'Chaves da inscrição push inválidas'],
  [/^HTTP (\d+): redirect not followed$/, 'HTTP $1: redirecionamento não seguido'],
  [/^Firebase refused the service account \(HTTP (\d+)\)$/, 'O Firebase recusou a conta de serviço (HTTP $1)'],
  [/^FCM UNREGISTERED$/, 'Firebase: o navegador não está mais registrado'],
  [/^FCM SENDER_ID_MISMATCH$/, 'Firebase: o navegador foi registrado em outro projeto'],
  [/^FCM INVALID_ARGUMENT$/, 'Firebase: mensagem ou token inválido'],
  [/^FCM QUOTA_EXCEEDED$/, 'Firebase: limite de envios excedido'],
  [/^FCM UNAVAILABLE$/, 'Firebase indisponível'],
  [/^FCM INTERNAL$/, 'Erro interno do Firebase'],
  [/^FCM THIRD_PARTY_AUTH_ERROR$/, 'Firebase: o serviço de push do navegador recusou a credencial'],
  [/^FCM (.+)$/, 'Firebase: $1'],
  [/^empty token$/, 'Token do navegador vazio'],
  [/^message not encodable$/, 'Não foi possível montar a mensagem'],
  [/^request not buildable$/, 'Não foi possível montar a requisição'],
  // Reasons a queued delivery could not be sent (backend usecase/webhook, push and delivery).
  [/^webhook deleted$/, 'Webhook removido'],
  [/^webhook disabled$/, 'Webhook desativado'],
  [/^webhook not readable$/, 'Não foi possível ler o webhook'],
  [/^webhook settings not decryptable$/, 'Não foi possível decifrar o segredo ou os cabeçalhos do webhook'],
  [/^device removed$/, 'Navegador revogado'],
  [/^device not readable$/, 'Não foi possível ler o navegador'],
  [/^push key unavailable$/, 'Chave VAPID indisponível'],
  [/^device subscription not decryptable$/, 'Não foi possível decifrar a inscrição do navegador'],
  [/^device token not decryptable$/, 'Não foi possível decifrar o token do navegador'],
  [/^notice not readable$/, 'Não foi possível ler o aviso'],
  [/^push not configured$/, 'Notificações push não configuradas (Firebase)'],
  [/^attempt interrupted$/, 'Tentativa interrompida: a plataforma parou durante o envio'],
  [/^unknown channel$/, 'Canal desconhecido'],
]

export function sendErrorLabel(error: string): string {
  for (const [pattern, pt] of sendErrors) if (pattern.test(error)) return error.replace(pattern, pt)
  return error
}

const notificationEventLabels: Record<string, string> = {
  'alert.opened': 'Abertura',
  'alert.escalated': 'Agravamento',
  'alert.lowered': 'Atenuação',
  'alert.resolved': 'Recuperação',
  'alert.reminder': 'Lembrete',
  'notifications.suppressed': 'Aviso de envios suprimidos',
}

export function notificationEventLabel(code: string): string {
  return notificationEventLabels[code] ?? code
}

export const deliveryStatusLabel: Record<DeliveryStatus, string> = {
  pending: 'Pendente',
  processing: 'Enviando',
  accepted: 'Aceita',
  failed: 'Falha permanente',
  exhausted: 'Tentativas esgotadas',
  suppressed: 'Suprimida',
}

export const channelLabel: Record<DeliveryChannel, string> = { webhook: 'Webhook', push: 'Push' }

export const dockerStateLabel: Record<string, string> = {
  pending: 'Aguardando coleta',
  ok: 'OK',
  partial: 'Parcial',
  failing: 'Falhando',
  host_unavailable: 'Host indisponível',
  disabled: 'Desativado',
}

const containerStateLabels: Record<string, string> = {
  running: 'Em execução',
  exited: 'Parado',
  restarting: 'Reiniciando',
  paused: 'Pausado',
  created: 'Criado',
  dead: 'Morto',
  removing: 'Removendo',
}

export const containerStates = ['running', 'exited', 'restarting', 'paused', 'created', 'dead'] as const

export function containerStateLabel(code: string): string {
  return containerStateLabels[code] ?? code
}

const healthLabels: Record<string, string> = {
  healthy: 'Saudável',
  unhealthy: 'Unhealthy',
  starting: 'Iniciando',
  none: 'Sem healthcheck',
  '': 'Sem healthcheck',
}

export function healthLabel(code: string): string {
  return healthLabels[code] ?? code
}

const containerEventLabels: Record<string, string> = {
  discovered: 'Descoberto',
  started: 'Iniciado',
  stopped: 'Parado',
  restarted: 'Reiniciado',
  health_changed: 'Saúde alterada',
  state_changed: 'Estado alterado',
  removed: 'Removido',
  recreated: 'Recriado',
}

export function containerEventLabel(code: string): string {
  return containerEventLabels[code] ?? code
}

export const profileLabel: Record<string, string> = {
  viewer: 'Visualizador',
  operator: 'Operador',
  admin: 'Administrador',
}

export const permissionLabel: Record<Permission, string> = {
  'monitoring:read': 'Ver o monitoramento',
  'system:read': 'Ver o estado da plataforma',
  'platform:read': 'Ver a tela Monitoramento',
  'servers:read': 'Ver servidores',
  'servers:write': 'Cadastrar e alterar servidores',
  'containers:read': 'Ver containers',
  'containers:write': 'Alterar preferências de containers',
  'alerts:read': 'Ver alertas',
  'incidents:read': 'Ver incidentes',
  'credentials:read': 'Ver credenciais',
  'credentials:write': 'Gerenciar credenciais',
  'keys:install': 'Instalar e remover chaves',
  'settings:read': 'Ver as configurações gerais',
  'settings:write': 'Alterar as configurações gerais',
  'notifications:read': 'Ver notificações',
  'notifications:write': 'Gerenciar notificações',
  'users:read': 'Ver os usuários',
  'users:write': 'Administrar usuários e senhas',
  'audit:read': 'Ver a auditoria',
  'account:self': 'Gerenciar a própria conta',
  'access:read': 'Ver os acessos',
}

// --- Operations view of the platform ---

export const platformStateLabel: Record<PlatformState, string> = {
  normal: 'Normal',
  attention: 'Atenção',
  critical: 'Crítico',
  unavailable: 'Indisponível',
  maintenance: 'Em manutenção',
  unknown: 'Indeterminado',
}

const platformComponents: Record<string, string> = {
  application: 'API',
  requests: 'Requisições da API',
  database: 'Banco de dados',
  'collector.ssh': 'Coletor SSH',
  'collector.docker': 'Coletor Docker',
  notifications: 'Notificações',
  retention: 'Retenção de dados',
  auth: 'Autenticação',
  'channel.webhook': 'Canal Webhook',
  'channel.push': 'Canal push',
  fleet: 'Ambiente monitorado',
}

export function platformComponentLabel(code: string): string {
  return platformComponents[code] ?? code
}

const platformReasons: Record<string, string> = {
  stopped: 'Parado',
  stalled: 'Sem ciclo há mais de 30 s',
  refresh_failed: 'Falha ao carregar a lista de servidores',
  delayed: 'Coletas atrasadas',
  unreachable: 'Sem conexão',
  slow: 'Lentidão',
  never_ran: 'Ainda não executou',
  failed: 'A última execução falhou',
  overdue: 'Execução atrasada',
  workers_stopped: 'Workers parados',
  workers_stalled: 'Workers sem atividade há mais de 1 min',
  outbox_late: 'Eventos de alerta aguardando há mais de 1 min',
  outbox_stuck: 'Eventos de alerta parados há mais de 5 min',
  deliveries_overdue: 'Entregas atrasadas na fila há mais de 5 min',
  deliveries_exhausted: 'Entregas esgotaram as tentativas (24 h)',
  deliveries_failed: 'Entregas recusadas pelo destino (24 h)',
  no_recent_deliveries: 'Sem entregas nas últimas 24 h',
  failing: 'A maioria das entregas falhou (24 h)',
  some_failed: 'Algumas entregas falharam (24 h)',
  suppressed: 'Entregas suprimidas por excesso (24 h)',
  setup_required: 'Primeiro acesso pendente: quem abrir a plataforma cria o administrador',
  locked_accounts: 'Contas bloqueadas por senhas erradas',
  low_volume: 'Pouco tráfego para avaliar erros',
  server_errors: 'Erros 5xx acima do normal',
  no_servers: 'Nenhum servidor cadastrado',
  all_paused: 'Monitoramento pausado em todos os servidores',
  servers_unreachable: 'Servidores indisponíveis',
  critical_alerts: 'Alertas críticos abertos',
  servers_degraded: 'Servidores degradados',
  warning_alerts: 'Alertas abertos',
  query_failed: 'A consulta ao banco falhou',
  database_unavailable: 'Sem dados: banco indisponível',
  stale: 'Dados desatualizados: sem resposta da API',
}

export function platformReasonLabel(code: string): string {
  return platformReasons[code] ?? code
}
