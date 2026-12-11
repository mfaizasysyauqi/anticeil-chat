interface ResolveEmojiCodeParams {
  explicitCode: string;
  name: string;
}

export function resolveEmojiCode({ explicitCode, name }: ResolveEmojiCodeParams): string {
  return (
    explicitCode.trim() ||
    `:${name.trim().toLowerCase().replace(/[^a-z0-9_]/g, '')}:`
  );
}
