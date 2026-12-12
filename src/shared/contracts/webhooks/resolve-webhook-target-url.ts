interface ResolveWebhookTargetUrlParams {
  webhookUrl: string;
  apiBaseUrl: string;
}

export function resolveWebhookTargetUrl({
  webhookUrl,
  apiBaseUrl,
}: ResolveWebhookTargetUrlParams): string {
  return webhookUrl.startsWith('http') ? webhookUrl : `${apiBaseUrl}${webhookUrl}`;
}

export type { ResolveWebhookTargetUrlParams };
