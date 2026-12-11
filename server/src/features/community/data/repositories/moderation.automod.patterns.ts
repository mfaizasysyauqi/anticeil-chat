export const FLAGGED_ABUSE_WORDS = [
  'scam',
  'phishing',
  'carding',
  'slot gacor',
  'judol',
  'judi online',
  'hack akun',
  'kirim saldo',
  'cheat gratis',
  'token grabber',
];

export const SEVERE_PROFANITY_WORDS = [
  'anjing',
  'bangsat',
  'babi',
  'kontol',
  'memek',
  'ngentot',
  'fuck',
  'bitch',
  'asshole',
  'kys',
];

export const KNOWN_SPAM_PATTERNS = [
  /free[-.\s]?nitro/i,
  /discord[-.\s]?(?:nitro|gift|app\.ru)/i,
  /steamcommun[il]ty/i,
  /airdrop[-.\s]?claim/i,
  /wallet[-.\s]?connect[-.\s]?claim/i,
  /grabify\.link/i,
  /iplogger\.org/i,
  /@everyone\s+.*(?:http|free|claim|airdrop)/i,
];

export const EXPLICIT_URL_OR_NAME_PATTERN = /(nsfw|porn|xxx|hentai|nude|gore|explicit|bokep|sexvideo)/i;
