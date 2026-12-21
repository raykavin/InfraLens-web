// Mirrors of the backend DTOs (backend/internal/dto, Swagger). Same
// snake_case names; null means "unavailable".

export type Page<T> = {
  data: T[]
  total: number
  page: number
  per_page: number
  total_pages: number
  has_next: boolean
  has_prev: boolean
}

export type PageRequest = { page: number; per_page: number }

export const availabilityStates = ['pending', 'up', 'degraded', 'unreachable', 'auth_error', 'disabled'] as const
export type Availability = (typeof availabilityStates)[number]

export type Severity = 'warning' | 'critical'
export type HostKeyStatus = 'unknown' | 'trusted' | 'mismatch'
export type CredentialStatus = 'active' | 'disabled'

export type CredentialRef = { id: number; name: string; fingerprint: string; status: CredentialStatus }
export type ServerRef = { id: number; name: string; host: string }

export type Server = {
  id: number
  name: string
  description: string
  host: string
  port: number
  username: string
  credential_id: number | null
  credential: CredentialRef | null
  tags: string[]
  monitoring_enabled: boolean
  docker_enabled: boolean
  archived_at: string | null
  host_key_status: HostKeyStatus
  host_key_fingerprint: string
  pending_host_key_fingerprint: string
  host_key_verified_at: string | null
  created_at: string
  updated_at: string
}

export type Status = {
  state: Availability
  consecutive_failures: number
  first_failure_at: string | null
  last_success_at: string | null
  last_failure_at: string | null
  last_collection_at: string | null
  last_result: '' | 'success' | 'partial' | 'failure'
  last_error_category: string
  last_error_message: string
  open_incident_id: number | null
  last_sample_at: string | null
  stale: boolean
  cpu_percent: number | null
  memory_percent: number | null
  swap_percent: number | null
  disk_max_percent: number | null
  load1: number | null
  cpu_count: number | null
  hostname: string
  os_name: string
  kernel_version: string
  architecture: string
  uptime_seconds: number | null
  iowait_percent: number | null
  load5: number | null
  load15: number | null
  mem_total_bytes: number | null
  mem_avail_bytes: number | null
  swap_total_bytes: number | null
  swap_used_bytes: number | null
  /** Mount point of the fullest filesystem ('' when unknown). */
  disk_max_mount: string
  disk_max_avail_bytes: number | null
  boot_time: string | null
  last_duration_ms: number | null
}

/** Container counts at the last Docker collection; null when Docker monitoring is off. */
export type DockerSummary = { state: string; stale: boolean; total: number; running: number; unhealthy: number }

export type ServerListItem = Server & {
  status: Status
  open_warnings: number
  open_criticals: number
  docker: DockerSummary | null
}

/** Latest I/O of one whole physical disk; null rates are unavailable. */
export type DiskIO = {
  device: string
  read_rate: number | null
  write_rate: number | null
  read_ops_rate: number | null
  write_ops_rate: number | null
  collected_at: string
}

/** Latest traffic of one interface; errors/drops counted since the previous collection. */
export type NetInterface = {
  interface: string
  rx_rate: number | null
  tx_rate: number | null
  rx_errors: number | null
  tx_errors: number | null
  rx_drops: number | null
  tx_drops: number | null
  collected_at: string
}

export type Filesystem = {
  mount_point: string
  device: string
  fs_type: string
  size_bytes: number
  used_bytes: number
  avail_bytes: number
  used_percent: number
  inodes_total: number | null
  inodes_used: number | null
  inodes_percent: number | null
  collected_at: string
}

export type Collection = {
  id: number
  started_at: string
  finished_at: string
  duration_ms: number
  result: 'success' | 'partial' | 'failure'
  error_category: string
  error_message: string
  missing: string[]
  cpu_percent: number | null
  mem_percent: number | null
  swap_percent: number | null
  load1: number | null
  load5: number | null
  load15: number | null
  mem_total_bytes: number | null
  mem_used_bytes: number | null
  swap_total_bytes: number | null
  swap_used_bytes: number | null
  uptime_seconds: number | null
}

export type KeyInstallation = {
  server_id: number
  credential_id: number
  remote_user: string
  status: 'installed' | 'failed' | 'removed'
  last_error: string
  installed_at: string | null
  verified_at: string | null
  removed_at: string | null
  updated_at: string
}

export type ServerDetail = {
  server: Server
  status: Status
  filesystems: Filesystem[]
  disks: DiskIO[]
  interfaces: NetInterface[]
  installations: KeyInstallation[]
  recent_collections: Collection[]
}

export type ServerInput = {
  name: string
  description: string
  host: string
  port: number
  username: string
  credential_id: number | null
  tags: string[]
  monitoring_enabled: boolean
}

export type HostKeyCheck = {
  status: HostKeyStatus
  presented_fingerprint: string
  presented_algorithm: string
  trusted_fingerprint: string
}

export type ConnectionResult = {
  ok: boolean
  category: string
  message: string
  host_key_status: HostKeyStatus
  presented_fingerprint: string
  duration_ms: number
}

export type MetricBucket = {
  start: string
  attempts: number
  failures: number
  cpu_avg: number | null
  cpu_max: number | null
  mem_avg: number | null
  mem_max: number | null
  swap_avg: number | null
  swap_max: number | null
  load1_avg: number | null
  load1_max: number | null
  iowait_avg: number | null
  iowait_max: number | null
}

export type DiskIOBucket = {
  device: string
  start: string
  read_avg: number | null
  read_max: number | null
  write_avg: number | null
  write_max: number | null
}

export type NetBucket = {
  interface: string
  start: string
  rx_avg: number | null
  rx_max: number | null
  tx_avg: number | null
  tx_max: number | null
  errors: number | null
  drops: number | null
}

export type FilesystemBucket = {
  mount_point: string
  start: string
  used_avg: number | null
  used_max: number | null
  inodes_max: number | null
}

export type MetricStats = {
  samples: number
  cpu_avg: number | null
  cpu_max: number | null
  mem_avg: number | null
  mem_max: number | null
  swap_avg: number | null
  swap_max: number | null
  load1_avg: number | null
  load1_max: number | null
  iowait_avg: number | null
  iowait_max: number | null
}

export type AvailabilityReport = {
  period_seconds: number
  monitored_seconds: number
  down_seconds: number
  unmonitored_seconds: number
  availability_percent: number | null
  coverage_percent: number
}

export type History = {
  from: string
  to: string
  bucket_seconds: number
  metrics: MetricBucket[]
  filesystems: FilesystemBucket[]
  /** Only buckets with samples; missing buckets are gaps. */
  disks: DiskIOBucket[]
  networks: NetBucket[]
  stats: MetricStats
  availability: AvailabilityReport
  incidents: { id: number; start: string; end: string; open: boolean }[]
  reboots: string[]
}

/** One sparkline per ID; null values are gaps. */
export type Trends<P> = { from: string; to: string; bucket_seconds: number; series: Record<string, P[]> }
export type TrendPoint = { start: string; cpu: number | null; mem: number | null }

export type Credential = {
  id: number
  name: string
  description: string
  algorithm: string
  public_key: string
  fingerprint: string
  origin: 'generated' | 'imported'
  status: CredentialStatus
  rotated_from_id: number | null
  disabled_at: string | null
  created_at: string
  updated_at: string
  server_count?: number
}

export type CredentialDetail = {
  credential: Credential
  servers: ServerRef[]
  installations: KeyInstallation[]
}

export type KeyStep = { name: string; status: 'pending' | 'running' | 'done' | 'failed' | 'skipped'; message?: string }

export type KeyOperation = {
  id: string
  kind: 'install' | 'remove'
  server_id: number
  server_name: string
  credential_id: number
  remote_user: string
  status: 'running' | 'succeeded' | 'failed'
  message?: string
  steps: KeyStep[]
  started_at: string
  finished_at?: string
}

export type SkippedServer = { server_id: number; name: string; reason: string }
export type BulkInstall = { operations: KeyOperation[]; skipped: SkippedServer[] }

export type Rotation = {
  credential: Credential
  operations: KeyOperation[]
  skipped: { server_id: number; name: string; reason: string }[]
}

export type Alert = {
  id: number
  server: ServerRef | null
  server_id: number
  kind: string
  resource: string
  severity: Severity
  status: 'open' | 'resolved'
  value: number
  threshold: number
  message: string
  opened_at: string
  last_seen_at: string
  resolved_at: string | null
  resolution: string
  /** Newest container instance of a Docker alert. */
  container_id: number | null
}

export type AlertEvent = { event: string; severity: Severity; value: number; threshold: number; occurred_at: string }
export type AlertDetail = { alert: Alert; events: AlertEvent[] }

export type Incident = {
  id: number
  server: ServerRef | null
  server_id: number
  status: 'open' | 'resolved'
  cause: string
  cause_message: string
  last_success_at: string | null
  first_failure_at: string
  confirmed_at: string
  ended_at: string | null
  resolution: string
  failure_count: number
  duration_seconds: number
}

export type AuditEvent = {
  id: number
  occurred_at: string
  operation: string
  target_type: string
  target_id: number | null
  target_label: string
  result: 'success' | 'failure'
  detail: string
  /** Signed-in user who ran it; empty for events recorded before sign-in existed. */
  actor: string
}

/** "resource:action" permissions granted by the account's profile (backend internal/domain/access). */
export type Permission =
  | 'monitoring:read'
  | 'system:read'
  | 'platform:read'
  | 'servers:read'
  | 'servers:write'
  | 'containers:read'
  | 'containers:write'
  | 'alerts:read'
  | 'incidents:read'
  | 'credentials:read'
  | 'credentials:write'
  | 'keys:install'
  | 'settings:read'
  | 'settings:write'
  | 'notifications:read'
  | 'notifications:write'
  | 'users:read'
  | 'users:write'
  | 'audit:read'
  | 'account:self'
  | 'access:read'

/** Built-in profiles, from least to most privileged. */
export type Profile = 'viewer' | 'operator' | 'admin'

export type Session = {
  user: { id: number; username: string; name: string; email: string }
  /** The account's profile (one). */
  profiles: Profile[]
  permissions: Permission[]
  expires_at: string
}

export type LoginRequest = { username: string; password: string }

/** required: no account has a password yet; the first access creates the administrator. */
export type SetupStatus = { required: boolean }
export type SetupRequest = { username: string; name: string; password: string }

export type PasswordChangeRequest = { current_password: string; new_password: string }

/** An account as administrators see it: never its password. */
export type User = {
  id: number
  username: string
  name: string
  email: string
  profile: Profile
  disabled: boolean
  /** Refused until locked_until after repeated wrong passwords; a password reset unlocks it. */
  locked: boolean
  locked_until: string | null
  has_password: boolean
  password_changed_at: string | null
  last_login_at: string | null
  created_at: string
}

export type UserCreateRequest = { username: string; name: string; email: string; profile: Profile; password: string }
/** The username never changes. */
export type UserUpdateRequest = { name: string; email: string; profile: Profile; disabled: boolean }
export type PasswordResetRequest = { password: string }

export type Overview = {
  servers: number
  by_state: Partial<Record<Availability, number>>
  alerts: { warning: number; critical: number }
  open_incidents: number
  cpu_avg: number | null
  cpu_max: number | null
  memory_avg: number | null
  memory_max: number | null
  disk_avg: number | null
  disk_max: number | null
  last_collection_at: string | null
  oldest_incident_at: string | null
  containers: { total: number; running: number; stopped: number; unhealthy: number }
  /** Top servers per resource from the latest valid sample. */
  pressure: Partial<Record<'cpu' | 'memory' | 'disk', Pressure[]>>
}

export type Pressure = { server_id: number; name: string; value: number; mount?: string }

export type CollectorStats = {
  running: boolean
  started_at: string | null
  last_tick_at: string | null
  last_refresh_at: string | null
  last_refresh_error?: string
  servers: number
  in_flight: number
  delayed: number
  completed: number
  errors: number
  max_concurrent: number
  interval_seconds: number
}

export type SystemInfo = {
  application: { name: string; version: string }
  config_file: string
  restart_required: string
  exposure: { host: string; port: number; tls: boolean; allowed_origins: string[] | null; authentication: string }
  monitoring: {
    collect_interval_seconds: number
    connect_timeout_seconds: number
    command_timeout_seconds: number
    refresh_interval_seconds: number
    max_concurrent: number
    confirm_failures: number
    recovery_successes: number
    excluded_fs_types: string[] | null
    excluded_mount_prefixes: string[] | null
    default_ssh_port: number
  }
  alerts: {
    thresholds: Record<string, { warning: number; critical: number }>
    hysteresis: number
    min_consecutive: number
    partial_collections: number
  }
  retention: {
    metrics_seconds: number
    events_seconds: number
    deliveries_seconds: number
    cleanup_interval_seconds: number
    last_run: { ran_at: string; collections: number; incidents: number; alerts: number; audit_events: number; container_samples?: number; container_events?: number; deliveries?: number; error?: string } | null
  }
  security: { master_key_source: string; master_key_file?: string }
  docker: {
    collect_interval_seconds: number
    command_timeout_seconds: number
    max_concurrent: number
    confirm_failures: number
    thresholds: Record<string, { warning: number; critical: number }>
    restart_window_seconds: number
    /** docker.alerts.unhealthy in effect: a failing health check raises an alert (containers may decide otherwise). */
    unhealthy_alerts: boolean
    collector: CollectorStats
  }
  collector: CollectorStats
  event_subscribers: number
}

// Docker (observation only). Metrics are null when unavailable (stopped
// container, failed read); never treat null as 0.

export type DockerState = 'pending' | 'ok' | 'partial' | 'failing' | 'host_unavailable' | 'disabled'

export type DockerStatus = {
  state: DockerState
  stale: boolean
  engine_version: string
  api_version: string
  host_cpus: number | null
  host_memory_bytes: number | null
  last_collection_at: string | null
  last_success_at: string | null
  last_error_category: string
  last_error_message: string
  consecutive_failures: number
  duration_ms: number
  containers_total: number
  containers_running: number
  containers_unhealthy: number
  stats_missing: number
}

export type ServerDocker = { server_id: number; enabled: boolean; status: DockerStatus }

export type Container = {
  id: number
  server_id: number
  server: ServerRef | null
  container_id: string
  name: string
  identity_key: string
  image: string
  image_tag: string
  image_id: string
  compose_project: string
  compose_service: string
  state: string
  health: string
  created_at: string | null
  started_at: string | null
  finished_at: string | null
  exit_code: number | null
  restart_count: number
  restart_policy: string
  cpu_limit: number | null
  memory_limit_bytes: number | null
  replaces_id: number | null
  first_seen_at: string
  last_seen_at: string
  removed_at: string | null
  last_sample_at: string | null
  /** Per CPU: 200 = two full cores. */
  cpu_percent: number | null
  /** CPUs the container may use: its limit, or the host CPUs (4 = 400%). */
  cpu_capacity: number | null
  mem_used_bytes: number | null
  mem_limit_bytes: number | null
  mem_limit_source: '' | 'explicit' | 'host'
  mem_percent: number | null
  net_rx_rate: number | null
  net_tx_rate: number | null
  blk_read_rate: number | null
  blk_write_rate: number | null
  pids: number | null
  expect_running: boolean
  ignore_alerts: boolean
  /** Whether a failing health check raises an alert; null follows the global setting docker.alerts.unhealthy. */
  unhealthy_alerts: boolean | null
  docker_state: string
  stale: boolean
}

export type ContainerPort = { container: string; host_ip?: string; host_port?: string }
export type ContainerNetwork = { name: string; ip_address?: string }
export type ContainerMount = { type: string; source?: string; destination: string; read_only: boolean }

export type ContainerEvent = {
  kind: string
  /** docker: exact time from Docker; poll: happened in (not_before, occurred_at]. */
  source: 'docker' | 'poll'
  occurred_at: string
  not_before: string | null
  from: string
  to: string
  count: number
}

export type ContainerDetail = Container & {
  ports: ContainerPort[]
  networks: ContainerNetwork[]
  mounts: ContainerMount[]
  docker: DockerStatus
  events: ContainerEvent[]
  /** The global setting docker.alerts.unhealthy, what a null unhealthy_alerts follows. */
  unhealthy_alerts_global: boolean
}

export type ContainerBucket = {
  start: string
  samples: number
  cpu_avg: number | null
  cpu_max: number | null
  mem_avg: number | null
  mem_max: number | null
  mem_percent_max: number | null
  net_rx_rate: number | null
  net_tx_rate: number | null
  blk_read_rate: number | null
  blk_write_rate: number | null
  pids_max: number | null
}

export type ContainerHistory = { from: string; to: string; bucket_seconds: number; points: ContainerBucket[] }

/** unhealthy_alerts: null follows the global setting docker.alerts.unhealthy. */
export type ContainerPolicy = { expect_running: boolean; ignore_alerts: boolean; unhealthy_alerts: boolean | null }

/** Container sparkline bucket: cpu per CPU (may exceed 100), mem in bytes. */
export type ContainerTrendPoint = { start: string; cpu: number | null; mem: number | null }

/** flag: 1 on, 0 off. */
export type SettingUnit = 'seconds' | 'percent' | 'count' | 'points' | 'flag'

/** One operational setting; keys are the config.yml paths, durations in seconds. */
export type SettingField = {
  key: string
  unit: SettingUnit
  per_server: boolean
  /** In effect. */
  value: number
  /** Applies without an override: config.yml, or the global value for a server exception. */
  inherited: number
  override: number | null
}

export type Settings = {
  fields: SettingField[]
  updated_at: string | null
  updated_by: string
  /** Stored overrides not applied at startup (config.yml values apply meanwhile). */
  problem?: string
}

/**
 * Replaces every override; a key left out or null inherits. With
 * expected_updated_at, a save made by someone else since then fails with 409
 * ERR_SETTINGS_CHANGED instead of being undone.
 */
export type SettingsRequest = { overrides: Record<string, number | null>; expected_updated_at?: string | null }

/** The signed-in user's preference document (key → JSON value). */
export type Preferences = { values: Record<string, unknown>; updated_at: string | null }

export type AccessProfile = { id: Profile; permissions: Permission[] }

/** The built-in profiles; each account has one. */
export type AccessCatalog = {
  profiles: AccessProfile[]
}

/** A webhook as administrators see it: never the secret or the header values. */
export type Webhook = {
  id: number
  name: string
  description: string
  url: string
  enabled: boolean
  header_names: string[]
  timeout_seconds: number
  max_attempts: number
  created_at: string
  updated_at: string
  updated_by: string
}

/** A custom header; value null keeps the stored value (update). */
export type WebhookHeader = { name: string; value: string | null }

/**
 * Creates a webhook or replaces its editable fields. secret null keeps the
 * stored one (update); headers absent keeps every stored header.
 */
export type WebhookRequest = {
  name: string
  description: string
  url: string
  enabled: boolean
  secret: string | null
  headers?: WebhookHeader[]
  timeout_seconds: number
  max_attempts: number
}

/** What every webhook stays within now. */
export type WebhookPolicy = {
  max_timeout_seconds: number
  max_attempts: number
  max_headers: number
  /** The only non-public networks (CIDR) webhooks may reach. */
  private_networks: string[]
}

/** One send attempt; accepted means the destination took it, not that anyone read it. */
export type SendResult = {
  outcome: 'accepted' | 'failed' | 'rejected' | 'blocked'
  /** HTTP status of the response; 0 without a response. */
  status: number
  duration_ms: number
  error: string
  /** Start of the response body (printable text, at most 512 characters). */
  response: string
  sent_at: string
}

export type WebhookTestResult = SendResult & { delivery_id: string }

/** A browser where the signed-in user enabled push. */
export type PushDevice = {
  id: number
  label: string
  /** SHA-256 (hex) of the browser's FCM token, so a browser recognizes itself; the token never leaves the API. */
  token_sha256: string
  created_at: string
  last_success_at: string | null
  last_failure_at: string | null
  last_error: string
}

/** The public configuration of the Firebase web app browsers get their FCM token with. */
export type PushFirebase = {
  api_key: string
  auth_domain?: string
  project_id: string
  messaging_sender_id: string
  app_id: string
  /** Public key of the Firebase project's Web Push certificate. */
  vapid_key: string
}

/** enabled: the platform has Firebase configured; firebase is null otherwise. */
export type PushStatus = { enabled: boolean; firebase: PushFirebase | null; devices: PushDevice[] }

/** previous_token_sha256: the token this browser had before, when Firebase replaced it. */
export type PushSubscribeRequest = { token: string; previous_token_sha256?: string; label: string }

/** removed: the push service no longer knew the token and the device was deleted. */
export type PushTestResult = SendResult & { removed: boolean }

/**
 * Which alert transitions reach which webhooks and users (N:N). Empty
 * filter lists match everything; the Docker filters (compose_projects,
 * services, containers) only match container alerts.
 */
export type NotificationRule = {
  id: number
  name: string
  description: string
  enabled: boolean
  /** Alert kinds that trigger the rule; empty covers every kind. */
  kinds: string[]
  /** Improvements (lowered, resolved) compare the highest severity the alert reached. */
  min_severity: Severity
  on_open: boolean
  /** Escalated or lowered. */
  on_change: boolean
  on_recovery: boolean
  server_ids: number[]
  tags: string[]
  compose_projects: string[]
  services: string[]
  containers: string[]
  /** Shortest time between two notified openings of the same condition. */
  cooldown_seconds: number
  /** Reminder while the alert stays open; 0 never reminds. */
  repeat_seconds: number
  webhook_ids: number[]
  user_ids: number[]
  created_at: string
  updated_at: string
  updated_by: string
}

export type NotificationRuleRequest = Omit<NotificationRule, 'id' | 'created_at' | 'updated_at' | 'updated_by'>

/** An account rules can notify; alerts and containers come from its profile (a disabled account receives nothing). */
export type NotificationRecipient = {
  id: number
  name: string
  email: string
  alerts: boolean
  containers: boolean
  /** Browsers with push enabled; with 0 nothing reaches the user. */
  devices: number
  /** A disabled account receives nothing. */
  disabled: boolean
  last_login_at: string | null
}

export const deliveryStatuses = ['pending', 'processing', 'accepted', 'failed', 'exhausted', 'suppressed'] as const
export type DeliveryStatus = (typeof deliveryStatuses)[number]
export type DeliveryChannel = 'webhook' | 'push'

/** One notification for one destination. Accepted means the destination took it, not that anyone read it. */
export type Delivery = {
  id: number
  /** The X-InfraLens-Delivery header, the same on every attempt. */
  public_id: string
  event_type: string
  alert_id: number | null
  rules: { id: number; name: string }[]
  server_id: number | null
  /** Server, kind, resource and severity as of the event. */
  server_name: string
  kind: string
  resource: string
  severity: Severity | ''
  channel: DeliveryChannel
  destination: string
  webhook_id: number | null
  user_id: number | null
  status: DeliveryStatus
  attempts: number
  max_attempts: number
  /** Set while pending. */
  next_attempt_at: string | null
  last_status: number
  last_error: string
  created_at: string
  completed_at: string | null
}

export type DeliveryAttempt = Omit<SendResult, 'sent_at'> & { number: number; started_at: string }

/** payload: what every attempt sends (the webhook envelope or the generic push notice); attempt_log: oldest first. */
export type DeliveryDetail = Delivery & { payload: unknown; attempt_log: DeliveryAttempt[] }

export type DeliverySearch = {
  query?: string
  status?: DeliveryStatus
  channel?: DeliveryChannel
  alert_id?: number
  page: PageRequest
}

// --- Operations view of the platform (GET /platform/status) ---

/** Operational states, from best to worst; "unknown" is never shown as normal. */
export const platformStates = ['normal', 'maintenance', 'unknown', 'attention', 'critical', 'unavailable'] as const
export type PlatformState = (typeof platformStates)[number]
export type PlatformVerdict = { state: PlatformState; reasons: string[] }
export type PlatformProblem = PlatformVerdict & { component: string }
export type PlatformRequestMinute = {
  at: string
  requests: number
  client_errors: number
  server_errors: number
  avg_ms: number
  p95_ms: number
}
export type PlatformCollector = PlatformVerdict & {
  id: 'ssh' | 'docker'
  running: boolean
  started_at: string | null
  last_tick_at: string | null
  last_refresh_at: string | null
  servers: number
  in_flight: number
  delayed: number
  completed: number
  errors: number
  max_concurrent: number
  interval_seconds: number
}
export type PlatformChannel = PlatformVerdict & {
  id: 'webhook' | 'push'
  accepted: number
  failed: number
  pending: number
  suppressed: number
}
export type PlatformStatus = {
  generated_at: string
  state: PlatformState
  problems: PlatformProblem[]
  application: PlatformVerdict & {
    version: string
    started_at: string
    uptime_seconds: number
    goroutines: number
    memory_bytes: number
    heap_bytes: number
    cpus: number
    event_subscribers: number
  }
  requests: PlatformVerdict & {
    since: string
    window_minutes: number
    window: PlatformRequestMinute
    minutes: PlatformRequestMinute[]
  }
  database: PlatformVerdict & {
    reachable: boolean
    latency_ms: number
    open_connections: number
    in_use: number
    idle: number
    wait_count: number
    wait_ms: number
  }
  collectors: PlatformCollector[]
  notifications: PlatformVerdict & {
    workers_running: boolean
    workers: number
    last_dispatch_at: string | null
    last_send_at: string | null
    queue: { outbox: number; outbox_oldest_at: string | null; queued: number; overdue: number } | null
    window_hours: number
    by_status: Record<string, number> | null
    channels: PlatformChannel[]
  }
  retention: PlatformVerdict & { last_run_at: string | null; removed: number; failed: boolean; interval_seconds: number }
  /** Counts are null when they could not be read. */
  auth: PlatformVerdict & {
    /** No account has a password yet: the first access creates the administrator. */
    setup_required: boolean | null
    active_sessions: number | null
    /** Locked after repeated wrong passwords. */
    locked_accounts: number | null
  }
  key_operations: { running: number; succeeded: number; failed: number }
  fleet: PlatformVerdict & {
    servers: number | null
    by_state: Record<string, number> | null
    alerts: { warning: number; critical: number } | null
    open_incidents: number | null
    oldest_incident_at: string | null
    last_collection_at: string | null
    containers: { total: number; running: number; stopped: number; unhealthy: number } | null
  }
  audit_failures: {
    known: boolean
    window_hours: number
    total: number
    operations: { operation: string; count: number; last_at: string }[]
  }
}
