import { useEffect, useState } from 'react';
import { ttsByok, type TtsByokConfig } from '@/shared/api/voice/tts-byok';

export function useTtsByokConfig(): TtsByokConfig {
  const [config, setConfig] = useState<TtsByokConfig>(() => ttsByok.read());

  useEffect(() => {
    const sync = () => setConfig(ttsByok.read());
    window.addEventListener(ttsByok.CHANGE_EVENT, sync);
    return () => window.removeEventListener(ttsByok.CHANGE_EVENT, sync);
  }, []);

  return config;
}
