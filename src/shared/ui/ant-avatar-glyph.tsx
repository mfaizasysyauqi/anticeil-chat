import { cn } from '@/shared/utils/index';

export function AntAvatarGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <g stroke="currentColor" strokeWidth="3.5" strokeLinecap="round">
        <path d="M27.5 12.9C24.5 8 20.5 6 14.5 6" />
        <path d="M36.5 12.9C39.5 8 43.5 6 49.5 6" />
        <circle cx="14.5" cy="6" r="1.6" fill="currentColor" stroke="none" />
        <circle cx="49.5" cy="6" r="1.6" fill="currentColor" stroke="none" />
        <circle cx="32" cy="24" r="12" />
        <path d="M12 60C12 48.954 20.954 40 32 40C43.046 40 52 48.954 52 60" />
      </g>
    </svg>
  );
}

export function AntDefaultAvatar({
  isActive,
  className,
}: {
  isActive?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex h-full w-full items-center justify-center rounded-full transition-colors duration-200',
        isActive
          ? 'bg-transparent text-primary'
          : 'bg-gradient-to-br from-primary to-accent-indigo text-primary-foreground',
        className,
      )}
    >
      <AntAvatarGlyph className="h-[62%] w-[62%]" />
    </div>
  );
}
