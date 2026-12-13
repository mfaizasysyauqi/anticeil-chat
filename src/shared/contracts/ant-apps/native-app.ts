import type { VoiceAppDefinition } from '@/shared/contracts/voice/voice-activities';

export type NativeAppDescriptor = VoiceAppDefinition;

export type NativeAppCategory = NativeAppDescriptor['category'];
