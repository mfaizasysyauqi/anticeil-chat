export interface DeviceTrialRecord {
  deviceHash: string;
  firstUserId: string;
  trialSecondsUsed: number;
  cooldownUntil: string | null;
}
