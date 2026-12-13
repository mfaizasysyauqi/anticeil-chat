import { beforeEach, describe, expect, it } from 'bun:test';
import { callMediaFrameRegistry } from '../../src/shared/hooks/call-media-registry';

const frame = (id: string, kind: 'camera' | 'screen' = 'camera') => ({
  id,
  kind,
  userName: `User ${id}`,
  dataUrl: `data:image/jpeg;base64,${id}`,
  width: 280,
  height: 158,
});

describe('callMediaFrameRegistry', () => {
  beforeEach(() => {
    callMediaFrameRegistry.clear();
  });

  it('stores a published frame', () => {
    callMediaFrameRegistry.publish(frame('a'));

    expect(callMediaFrameRegistry.getSnapshot()).toHaveLength(1);
    expect(callMediaFrameRegistry.getSnapshot()[0].id).toBe('a');
  });

  it('replaces a frame with the same id instead of duplicating it', () => {
    callMediaFrameRegistry.publish(frame('a'));
    callMediaFrameRegistry.publish(frame('a', 'screen'));

    const snapshot = callMediaFrameRegistry.getSnapshot();
    expect(snapshot).toHaveLength(1);
    expect(snapshot[0].kind).toBe('screen');
  });

  it('keeps frames of different ids', () => {
    callMediaFrameRegistry.publish(frame('a'));
    callMediaFrameRegistry.publish(frame('b', 'screen'));

    expect(callMediaFrameRegistry.getSnapshot()).toHaveLength(2);
  });

  it('notifies subscribers on change', () => {
    let calls = 0;
    const unsubscribe = callMediaFrameRegistry.subscribe(() => {
      calls += 1;
    });

    callMediaFrameRegistry.publish(frame('a'));
    unsubscribe();
    callMediaFrameRegistry.publish(frame('b'));

    expect(calls).toBe(1);
  });

  it('clears every frame', () => {
    callMediaFrameRegistry.publish(frame('a'));
    callMediaFrameRegistry.clear();

    expect(callMediaFrameRegistry.getSnapshot()).toHaveLength(0);
  });
});
