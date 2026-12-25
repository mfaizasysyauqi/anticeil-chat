import { useCallback, useSyncExternalStore } from 'react';
import { AntAppStage, type AntAppStageProps } from '@/shared/ui/voice-ant-apps/antapp-stage';

let hostElement: HTMLDivElement | null = null;
let homeElement: HTMLElement | null = null;
let ownerToken: string | null = null;
let publishedProps: AntAppStageProps | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export const antAppSurface = {
  registerHost(element: HTMLDivElement | null): void {
    hostElement = element;
    if (element && !homeElement && element.parentElement) homeElement = element.parentElement;
  },

  adopt(token: string, slot: HTMLElement): void {
    if (!hostElement) return;
    ownerToken = token;
    if (hostElement.parentElement !== slot) slot.appendChild(hostElement);
  },

  release(token: string): void {
    if (ownerToken !== token) return;
    ownerToken = null;
    if (hostElement && homeElement) homeElement.appendChild(hostElement);
  },

  publishProps(props: AntAppStageProps | null): void {
    publishedProps = props;
    emit();
  },

  getProps(): AntAppStageProps | null {
    return publishedProps;
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function AntAppSurfaceHost() {
  const props = useSyncExternalStore(antAppSurface.subscribe, antAppSurface.getProps);
  const setHost = useCallback(
    (element: HTMLDivElement | null) => antAppSurface.registerHost(element),
    [],
  );

  return (
    <div className="hidden">
      <div ref={setHost} data-antapp-surface="host" className="flex h-full min-h-0 w-full flex-col">
        {props ? <AntAppStage {...props} /> : null}
      </div>
    </div>
  );
}
