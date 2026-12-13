import type { LucideIcon } from 'lucide-react';
import {
  Ban,
  Cat,
  Circle,
  Clapperboard,
  ClipboardList,
  Coffee,
  Crown,
  Droplet,
  Flower2,
  Gamepad2,
  Gem,
  Ghost,
  Globe,
  Hexagon,
  Leaf,
  Mic,
  Orbit,
  Hourglass,
  PawPrint,
  Rocket,
  Shield,
  Smile,
  Star,
  Tag,
  Telescope,
  Upload,
  User,
  Utensils,
  Wand2,
  Zap,
} from 'lucide-react';
import type { ContentIconName } from '@/shared/contracts/icons/content-icon';

const CONTENT_ICONS: Record<ContentIconName, LucideIcon> = {
  globe: Globe,
  smile: Smile,
  shield: Shield,
  zap: Zap,
  mic: Mic,
  droplet: Droplet,
  gem: Gem,
  user: User,
  clipboard: ClipboardList,
  star: Star,
  flower: Flower2,
  honey: Hexagon,
  rocket: Rocket,
  crown: Crown,
  tag: Tag,
  ghost: Ghost,
  orbit: Orbit,
  circle: Circle,
  ban: Ban,
  cat: Cat,
  telescope: Telescope,
  leaf: Leaf,
  gamepad: Gamepad2,
  coffee: Coffee,
  utensils: Utensils,
  wand: Wand2,
  paw: PawPrint,
  upload: Upload,
  hourglass: Hourglass,
  clapperboard: Clapperboard,
};

export interface ContentIconProps {
  name: ContentIconName;
  className?: string;
}

export function ContentIcon({ name, className }: ContentIconProps) {
  const Icon = CONTENT_ICONS[name] ?? Star;
  return <Icon className={className} />;
}
