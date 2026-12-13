import { describe, expect, test } from 'bun:test';
import {
  floatingCallDockPosition,
  type DockPersistedState,
} from '../../src/shared/ui/voice/floating-call-dock-position';

class MemoryStorage implements Storage {
  private readonly items = new Map<string, string>();

  get length(): number {
    return this.items.size;
  }

  clear(): void {
    this.items.clear();
  }

  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  key(index: number): string | null {
    return Array.from(this.items.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }

  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

const viewport = { width: 1280, height: 720 };
const dock = { dockWidth: 300, dockHeight: 220 };
const rightEdge = viewport.width - dock.dockWidth - 8;
const bottomEdge = viewport.height - dock.dockHeight - 8;

describe('floatingCallDockPosition.clampPoint', () => {
  test('keeps a point that is already inside the viewport', () => {
    expect(floatingCallDockPosition.clampPoint({ point: { x: 400, y: 300 }, ...dock, viewport })).toEqual({
      x: 400,
      y: 300,
    });
  });

  test('pulls a point back from the right and bottom edges', () => {
    expect(floatingCallDockPosition.clampPoint({ point: { x: 5000, y: 5000 }, ...dock, viewport })).toEqual({
      x: rightEdge,
      y: bottomEdge,
    });
  });

  test('keeps the point off negative coordinates', () => {
    expect(floatingCallDockPosition.clampPoint({ point: { x: -200, y: -90 }, ...dock, viewport })).toEqual({
      x: 8,
      y: 8,
    });
  });

  test('falls back to the margin when the dock is larger than the viewport', () => {
    expect(
      floatingCallDockPosition.clampPoint({
        point: { x: 300, y: 300 },
        dockWidth: 2000,
        dockHeight: 2000,
        viewport,
      }),
    ).toEqual({ x: 8, y: 8 });
  });
});

describe('floatingCallDockPosition.snapPointToEdges', () => {
  test('snaps to the left and top edges when close enough', () => {
    expect(floatingCallDockPosition.snapPointToEdges({ point: { x: 22, y: 18 }, ...dock, viewport })).toEqual({
      x: 8,
      y: 8,
    });
  });

  test('snaps to the right and bottom edges when close enough', () => {
    expect(
      floatingCallDockPosition.snapPointToEdges({
        point: { x: rightEdge - 20, y: bottomEdge - 20 },
        ...dock,
        viewport,
      }),
    ).toEqual({ x: rightEdge, y: bottomEdge });
  });

  test('leaves a point in the middle of the screen untouched', () => {
    expect(floatingCallDockPosition.snapPointToEdges({ point: { x: 400, y: 300 }, ...dock, viewport })).toEqual({
      x: 400,
      y: 300,
    });
  });
});

describe('floatingCallDockPosition storage', () => {
  test('round-trips position and minimized state', () => {
    const storage = new MemoryStorage();
    const state: DockPersistedState = { position: { x: 120, y: 240 }, minimized: true };
    floatingCallDockPosition.persistState('dock', state, storage);
    expect(floatingCallDockPosition.readStoredState('dock', storage)).toEqual(state);
  });

  test('reads nothing when the key is missing', () => {
    expect(floatingCallDockPosition.readStoredState('missing', new MemoryStorage())).toEqual({
      position: null,
      minimized: null,
    });
  });

  test('ignores corrupt JSON', () => {
    const storage = new MemoryStorage();
    storage.setItem('dock', '{not json');
    expect(floatingCallDockPosition.readStoredState('dock', storage)).toEqual({
      position: null,
      minimized: null,
    });
  });

  test('ignores values with the wrong shape', () => {
    const storage = new MemoryStorage();
    storage.setItem('dock', JSON.stringify({ position: { x: 'left' }, minimized: 'yes' }));
    expect(floatingCallDockPosition.readStoredState('dock', storage)).toEqual({
      position: null,
      minimized: null,
    });
  });

  test('does not throw without a storage', () => {
    expect(floatingCallDockPosition.readStoredState('dock', null)).toEqual({
      position: null,
      minimized: null,
    });
    expect(() =>
      floatingCallDockPosition.persistState('dock', { position: null, minimized: false }, null),
    ).not.toThrow();
  });
});
