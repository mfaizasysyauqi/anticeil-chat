export function buildRecordingFileName(date: Date): string {
  const pad = (value: number, length = 2) => String(value).padStart(length, '0');
  return [
    'overlay-rec-',
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`,
    '-',
    `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`,
    '-',
    pad(date.getMilliseconds(), 3),
    '.webm',
  ].join('');
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}
