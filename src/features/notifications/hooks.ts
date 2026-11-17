import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import type {
  Delivery,
  DeliveryDetail,
  DeliverySearch,
  NotificationRecipient,
  NotificationRule,
  NotificationRuleRequest,
  Page,
  PageRequest,
  Webhook,
  WebhookPolicy,
  WebhookRequest,
  WebhookTestResult,
} from '@/api/types'

export function useWebhooks(req: { query?: string; page: PageRequest }) {
  return useQuery({
    queryKey: ['webhooks', req],
    queryFn: ({ signal }) => api.post<Page<Webhook>>('/webhooks/search', req, signal),
    placeholderData: keepPreviousData,
  })
}

/** Limits every webhook stays within (timeout, attempts, private networks). */
export function useWebhookPolicy() {
  return useQuery({ queryKey: ['webhook-policy'], queryFn: ({ signal }) => api.get<WebhookPolicy>('/webhooks/policy', signal) })
}

export function useSaveWebhook() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: WebhookRequest }) =>
      id ? api.patch<Webhook>(`/webhooks/${id}`, body) : api.post<Webhook>('/webhooks', body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['webhooks'] }),
  })
}

export function useDeleteWebhook() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.del(`/webhooks/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['webhooks'] })
      void qc.invalidateQueries({ queryKey: ['notification-rules'] }) // the webhook leaves the rules that used it
    },
  })
}

/** One signed test event, single attempt; the answer describes a failed send too. */
export function useTestWebhook() {
  return useMutation({ mutationFn: (id: number) => api.post<WebhookTestResult>(`/webhooks/${id}/test`) })
}

export function useRules(req: { query?: string; page: PageRequest }) {
  return useQuery({
    queryKey: ['notification-rules', req],
    queryFn: ({ signal }) => api.post<Page<NotificationRule>>('/notification-rules/search', req, signal),
    placeholderData: keepPreviousData,
  })
}

/** The users rules can notify, with what they may receive and how many browsers have push (needs users:read). */
export function useRecipients(enabled: boolean) {
  return useQuery({
    queryKey: ['notification-recipients'],
    queryFn: ({ signal }) => api.get<NotificationRecipient[]>('/notification-rules/recipients', signal),
    enabled,
  })
}

export function useSaveRule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: NotificationRuleRequest }) =>
      id ? api.patch<NotificationRule>(`/notification-rules/${id}`, body) : api.post<NotificationRule>('/notification-rules', body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notification-rules'] }),
  })
}

export function useDeleteRule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.del(`/notification-rules/${id}`),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notification-rules'] }),
  })
}

/** Delivery history, newest first, without payloads. */
export function useDeliveries(req: DeliverySearch) {
  return useQuery({
    queryKey: ['notification-deliveries', req],
    queryFn: ({ signal }) => api.post<Page<Delivery>>('/notification-deliveries/search', req, signal),
    placeholderData: keepPreviousData,
  })
}

/** A delivery with its payload and attempts; null reads nothing. */
export function useDelivery(id: number | null) {
  return useQuery({
    queryKey: ['notification-delivery', id],
    queryFn: ({ signal }) => api.get<DeliveryDetail>(`/notification-deliveries/${id}`, signal),
    enabled: id !== null,
  })
}
