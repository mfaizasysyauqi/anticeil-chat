import type { CopilotRepository } from '../../domain/repositories/copilot-repository';
import { getCopilotSession, upsertCopilotSession } from './copilot-db.sessions';
import { getWalletFromStore, saveWalletToStore } from './copilot-db.wallets';
import { listVoiceProfilesForUser } from './copilot-db.voices';
import { getCircuitBreakerStatus, recordCopilotApiSpendUsd } from './copilot-entitlement.tiers';
import {
  authorizeCopilotModeStart,
  buildCopilotEntitlementState,
  meterCopilotHeartbeat,
} from './copilot-entitlement.state';
import {
  consumeDewFromWallet,
  creditCopilotDewSeconds,
  getOrSyncUserCopilotWallet,
  getUserDewBalance,
} from './copilot-entitlement.wallet';
import { getDeviceTrialRecord, saveDeviceTrialRecord } from './copilot-entitlement.trials';
import { getCachedUserCv, parseAndCacheUserCv } from './cv-parser.service';
import {
  generateWarmupTurn,
  processApplicantTurn,
  processInterviewerTurn,
  synthesizeKokoroSpeech,
  transcribeCopilotAudio,
  translateApplicantSpeech,
} from './copilot-ai.service';

export const copilotRepository: CopilotRepository = {
  getWalletFromStore,
  saveWalletToStore,
  getOrSyncUserCopilotWallet,
  getUserDewBalance,
  consumeDewFromWallet,
  creditCopilotDewSeconds,
  upsertCopilotSession,
  getCopilotSession,
  listVoiceProfilesForUser,
  buildCopilotEntitlementState,
  authorizeCopilotModeStart,
  meterCopilotHeartbeat,
  getDeviceTrialRecord,
  saveDeviceTrialRecord,
  getCircuitBreakerStatus,
  recordCopilotApiSpendUsd,
  getCachedUserCv,
  parseAndCacheUserCv,
  transcribeCopilotAudio,
  processInterviewerTurn,
  translateApplicantSpeech,
  synthesizeKokoroSpeech,
  processApplicantTurn,
  generateWarmupTurn,
};
