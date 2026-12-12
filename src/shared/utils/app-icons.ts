import type React from 'react';
import { Gamepad2, Sparkles, Tv } from 'lucide-react';
import type { VoiceAppDefinition } from '@/shared/contracts/voice/voice-activities';

export function resolveValidAppIcon(app: Partial<VoiceAppDefinition>): React.ElementType {
  const icon = app.icon as any;
  if (typeof icon === 'function' || (typeof icon === 'object' && icon !== null && '$$typeof' in icon)) {
    return icon;
  }
  if (app.category === 'game') return Gamepad2;
  if (app.category === 'entertainment') return Tv;
  return Sparkles;
}
