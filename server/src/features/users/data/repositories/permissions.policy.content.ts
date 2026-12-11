import { ContentSensitivityKind } from '../../domain/entities/permissions.types';

const SPAM_PATTERNS: RegExp[] = [
  /free\s*(nitro|nectar|crypto|gift|robux)/i,
  /claim\s*(your\s*)?(prize|gift|airdrop|reward)/i,
  /airdrop.*(claim|connect|wallet)/i,
  /steamcommun[il1]ty|disc0rd|antice[il1]gift/i,
  /(bit\.ly|tinyurl\.com|t\.me\/joinchat)/i,
  /@everyone/i,
  /(.)\1{14,}/,
];

const DANGEROUS_EXT_RE = /\.(exe|bat|cmd|scr|vbs|pif|msi)$/i;

export function detectSpamMessage(content?: string, attachments?: any[], explicitSpam?: boolean): boolean {
  if (explicitSpam) return true;
  const text = String(content || '').trim();
  if (text && SPAM_PATTERNS.some((re) => re.test(text))) {
    return true;
  }
  if (Array.isArray(attachments)) {
    for (const att of attachments) {
      const name = String(att?.name || att?.url || '');
      if (name && DANGEROUS_EXT_RE.test(name)) return true;
    }
  }
  return false;
}

export function classifyMessageSensitivity(
  content?: string,
  attachments?: any[],
  explicitSensitivity?: any,
  options?: { scanSafeDm?: boolean },
): { sensitivity: ContentSensitivityKind | null; annotatedAttachments: any[]; dmSafetyFlag: 'explicit' | 'suspicious' | null } {
  const list = Array.isArray(attachments) ? attachments : [];
  let msgLevel: ContentSensitivityKind | null =
    explicitSensitivity === 'graphic' || explicitSensitivity === 'mature' ? explicitSensitivity : null;
  let dmSafetyFlag: 'explicit' | 'suspicious' | null = null;

  const annotatedAttachments = list.map((att) => {
    if (!att || typeof att !== 'object') return att;
    const rawLevel = att.sensitivity;
    const labelStr = `${att.name || ''} ${att.url || ''}`.toLowerCase();

    let level: ContentSensitivityKind | null =
      rawLevel === 'graphic' || rawLevel === 'mature' ? rawLevel : null;

    if (!level) {
      if (att.isGraphic || /\b(gore|graphic|violence|blood)_/i.test(labelStr) || /_(gore|graphic)\b/i.test(labelStr)) {
        level = 'graphic';
      } else if (
        att.isMature ||
        att.isNsfw ||
        att.isSensitive ||
        /\b(nsfw|mature|explicit|18\+|nude|porn)_/i.test(labelStr) ||
        /_(nsfw|mature|explicit)\b/i.test(labelStr)
      ) {
        level = 'mature';
      }
    }

    if (level === 'graphic') msgLevel = 'graphic';
    else if (level === 'mature' && !msgLevel) msgLevel = 'mature';

    return level ? { ...att, sensitivity: level } : att;
  });

  if (typeof content === 'string') {
    if (/\[(graphic|gore)\]/i.test(content)) msgLevel = 'graphic';
    else if (!msgLevel && /\[(nsfw|mature|18\+)\]/i.test(content)) msgLevel = 'mature';

    if (options?.scanSafeDm) {
      const lower = content.toLowerCase();
      if (SPAM_PATTERNS.some((re) => re.test(content))) {
        dmSafetyFlag = 'suspicious';
      } else if (/\b(nsfw|porn|xxx|hentai|nude|onlyfans\.com|18\+)\b/i.test(lower)) {
        dmSafetyFlag = 'explicit';
        if (!msgLevel) msgLevel = 'mature';
      }
    }
  }

  return { sensitivity: msgLevel, annotatedAttachments, dmSafetyFlag };
}
