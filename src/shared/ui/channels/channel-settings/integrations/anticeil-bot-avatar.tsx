import { AnticeilLogo } from '@/shared/ui/anticeil-logo';
import { cn } from '@/shared/utils';

const ANTICEIL_BOT_VARIANTS = [
  { useGradient: true, containerClass: 'bg-primary/10 border-primary/30 text-primary' },
  { useGradient: false, containerClass: 'bg-success/10 border-success/30 text-success-text' },
  { useGradient: false, containerClass: 'bg-info/10 border-info/30 text-info-text' },
  {
    useGradient: false,
    containerClass: 'bg-accent-purple/10 border-accent-purple/30 text-accent-purple-text',
  },
  { useGradient: false, containerClass: 'bg-warning/10 border-warning/30 text-warning-text' },
] as const;

function pickBotVariant(seed?: string) {
  if (!seed) return ANTICEIL_BOT_VARIANTS[0];
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return ANTICEIL_BOT_VARIANTS[hash % ANTICEIL_BOT_VARIANTS.length];
}

export function AnticeilBotAvatar({
  seed,
  logoClassName,
  className,
}: {
  seed?: string;
  logoClassName?: string;
  className?: string;
}) {
  const variant = pickBotVariant(seed);
  return (
    <div
      className={cn(
        'flex items-center justify-center w-full h-full border',
        variant.containerClass,
        className,
      )}
    >
      <AnticeilLogo useGradient={variant.useGradient} className={logoClassName} />
    </div>
  );
}
