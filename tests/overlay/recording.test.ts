import { describe, expect, it } from 'bun:test';
import {
  buildRecordingFileName,
  bytesToBase64,
} from '../../src/features/overlay/domain/usecases/recording';

describe('buildRecordingFileName', () => {
  it('builds a timestamped webm name', () => {
    const date = new Date(2026, 11, 13, 9, 5, 7, 42);

    expect(buildRecordingFileName(date)).toBe('overlay-rec-20261213-090507-042.webm');
  });
});

describe('bytesToBase64', () => {
  it('encodes bytes', () => {
    expect(bytesToBase64(new Uint8Array([104, 105]))).toBe('aGk=');
  });

  it('round-trips larger payloads', () => {
    const bytes = new Uint8Array(70_000);
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = index % 256;
    }
    const decoded = Uint8Array.from(atob(bytesToBase64(bytes)), (char) => char.charCodeAt(0));

    expect(decoded.length).toBe(bytes.length);
    expect(decoded[69_999]).toBe(bytes[69_999]);
  });
});
