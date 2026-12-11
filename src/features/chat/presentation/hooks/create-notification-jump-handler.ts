interface NotificationJumpHandlerParams {
  handleMarkNotificationRead: (id: string) => void;
  setActiveColonyId: (id: string) => void;
  setActiveChannelId: (id: string) => void;
  setHomeView: (view: any) => void;
  navigate: (path: string) => void;
}

export function createNotificationJumpHandler({
  handleMarkNotificationRead,
  setActiveColonyId,
  setActiveChannelId,
  setHomeView,
  navigate,
}: NotificationJumpHandlerParams) {
  return (item: any) => {
    if (!item) return;
    handleMarkNotificationRead(item.id);
    const targetColonyId = item.colonyId || 'anticeil';
    const isDirectMessage = Boolean(
      item.channelId?.startsWith('dm-') || item.channelId?.startsWith('gdm-')
    );

    setActiveColonyId(targetColonyId);
    if (item.channelId) {
      setActiveChannelId(item.channelId);
    }
    setHomeView(null as any);

    if (isDirectMessage) {
      navigate(`/channels/@me/${item.channelId}`);
    } else if (targetColonyId && targetColonyId !== 'anticeil') {
      navigate(`/channels/${targetColonyId}${item.channelId ? '/' + item.channelId : ''}`);
    } else if (item.channelId) {
      navigate(`/channels/${targetColonyId}/${item.channelId}`);
    }

    if (item.messageId) {
      let attempts = 0;
      const tryJump = () => {
        const el = document.getElementById(`msg-${item.messageId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.add('bg-primary/20', 'transition-colors', 'duration-500');
          setTimeout(() => el.classList.remove('bg-primary/20'), 2500);
        } else if (attempts < 20) {
          attempts++;
          setTimeout(tryJump, 150);
        }
      };
      setTimeout(tryJump, 150);
    }
  };
}
