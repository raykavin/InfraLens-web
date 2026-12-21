// Backend notification.KnownKinds, in its order. Docker kinds (vo.AlertKind.IsDocker)
// only reach users whose profile also allows containers:read.
export const hostKinds = ['unavailable', 'collection_failure', 'cpu', 'memory', 'swap', 'disk', 'inodes']
export const dockerKinds = ['container_stopped', 'container_unhealthy', 'container_restarts', 'container_cpu', 'container_memory', 'docker_collection']

/** Whether a rule with these kinds hears container alerts (no kind ticked means every kind). */
export const coversDocker = (kinds: string[]) => kinds.length === 0 || kinds.some((k) => dockerKinds.includes(k))
