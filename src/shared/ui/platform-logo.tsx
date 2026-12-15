import { CalendarDays, HardDrive, Mail, MessageSquare, NotebookText, Send, Workflow } from 'lucide-react';
import { cn } from '@/shared/utils/index';

export interface PlatformLogoProps {
  platformId?: string;
  className?: string;
}

export function PlatformLogo({ platformId, className }: PlatformLogoProps) {
  const id = (platformId || '').toLowerCase();

  if (id === 'github') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-label="GitHub"
        className={cn('size-4 text-foreground shrink-0', className)}
      >
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
        />
      </svg>
    );
  }

  if (id === 'twitch') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-label="Twitch"
        className={cn('size-4 text-brand-twitch shrink-0', className)}
      >
        <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
      </svg>
    );
  }

  if (id === 'youtube') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-label="YouTube"
        className={cn('size-4 text-brand-youtube shrink-0', className)}
      >
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    );
  }

  if (id === 'gmail') {
    return <Mail aria-label="Gmail" className={cn('size-4 text-[#EA4335] shrink-0', className)} />;
  }

  if (id === 'drive') {
    return (
      <HardDrive aria-label="Google Drive" className={cn('size-4 text-[#FBBC05] shrink-0', className)} />
    );
  }

  if (id === 'calendar') {
    return (
      <CalendarDays aria-label="Google Calendar" className={cn('size-4 text-[#4285F4] shrink-0', className)} />
    );
  }

  if (id === 'notion') {
    return (
      <NotebookText aria-label="Notion" className={cn('size-4 text-foreground shrink-0', className)} />
    );
  }

  if (id === 'telegram') {
    return <Send aria-label="Telegram" className={cn('size-4 text-[#229ED9] shrink-0', className)} />;
  }

  if (id === 'discord') {
    return (
      <MessageSquare aria-label="Discord" className={cn('size-4 text-[#5865F2] shrink-0', className)} />
    );
  }

  if (id === 'anticeil-flow') {
    return <Workflow aria-label="Anticeil Flow" className={cn('size-4 text-primary shrink-0', className)} />;
  }

  if (id === 'bluesky') {
    return (
      <svg
        viewBox="0 0 600 530"
        fill="currentColor"
        aria-label="Bluesky"
        className={cn('size-4 text-brand-bluesky shrink-0', className)}
      >
        <path d="m135.72 44.03c66.496 49.921 138.02 151.14 164.28 205.46 26.262-54.316 97.782-155.54 164.28-205.46 47.98-36.021 125.72-63.892 125.72 24.795 0 17.712-10.155 148.79-16.111 170.07-20.703 73.984-96.144 92.854-163.25 81.433 117.3 19.964 147.14 86.092 82.697 152.22-122.39 125.59-175.91-31.511-189.63-71.766-2.514-7.3797-3.6904-10.832-3.7077-7.8964-0.0174-2.9357-1.1937 0.51669-3.7077 7.8964-13.714 40.255-67.233 197.36-189.63 71.766-64.444-66.128-34.605-132.26 82.697-152.22-67.108 11.421-142.55-7.4491-163.25-81.433-5.9562-21.282-16.111-152.36-16.111-170.07 0-88.687 77.742-60.816 125.72-24.795z" />
      </svg>
    );
  }

  return null;
}
