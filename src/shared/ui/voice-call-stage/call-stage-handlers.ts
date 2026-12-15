import { toast } from 'sonner';

export interface CreateCallStageHandlersParams {
  t: (text: string, params?: Record<string, any>) => string;
  handleLaunchApp: (appId: string) => void;
  setIsInviteVoiceOpen: (open: boolean) => void;
  setCopiedVoiceCallLink: (copied: boolean) => void;
  callInviteUrl: string | undefined;
  activeAppId: string | null;
  currentActiveAppTitle: string | undefined;
}

export function createCallStageHandlers({
  t,
  handleLaunchApp,
  setIsInviteVoiceOpen,
  setCopiedVoiceCallLink,
  callInviteUrl,
  activeAppId,
  currentActiveAppTitle,
}: CreateCallStageHandlersParams) {
  const handleLaunchVoiceApp = (appId: string) => {
    handleLaunchApp(appId);
  };

  const handleCopyCallLink = () => {
    setIsInviteVoiceOpen(true);
  };

  const handleExecuteCopyCallLink = () => {
    if (callInviteUrl) {
      navigator.clipboard.writeText(callInviteUrl);
      setCopiedVoiceCallLink(true);
      toast.success(
        activeAppId
          ? t('Link panggilan & aktivitas {{title}} disalin!', {
              title: currentActiveAppTitle || '',
            })
          : t('Link panggilan berhasil disalin!'),
      );
      setTimeout(() => setCopiedVoiceCallLink(false), 2500);
    }
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  return {
    handleLaunchVoiceApp,
    handleCopyCallLink,
    handleExecuteCopyCallLink,
    handleToggleFullscreen,
  };
}
