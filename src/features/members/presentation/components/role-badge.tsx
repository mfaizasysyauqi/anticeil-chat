import { Crown, Shield, Bot } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { ColonyRole } from '@/features/chat/domain/entities/chat-types';
import { useTranslation } from '@/core/i18n/index';

export interface RoleBadgeProps {
  role?: ColonyRole;
  roleLabel?: string;
  defaultLabel?: string;
}

export function RoleBadge({ role, roleLabel }: RoleBadgeProps) {
  const { t } = useTranslation();
  switch (role) {
    case 'owner':
      return (
        <Badge className="bg-warning/15 text-warning-text hover:bg-warning/25 border-warning/20 text-xss px-1.5 py-0 uppercase font-semibold gap-1 shrink-0">
          <Crown className="w-2.5 h-2.5" /> {roleLabel || t('Pemilik')}
        </Badge>
      );
    case 'admin':
      return (
        <Badge className="bg-destructive/15 text-destructive-text hover:bg-destructive/25 border-destructive/20 text-xss px-1.5 py-0 uppercase font-semibold gap-1 shrink-0">
          <Shield className="w-2.5 h-2.5" /> {roleLabel || t('Admin')}
        </Badge>
      );
    case 'bot':
      return (
        <Badge className="bg-accent-indigo/15 text-accent-indigo-text hover:bg-accent-indigo/25 border-accent-indigo/20 text-xss px-1.5 py-0 uppercase font-semibold gap-1 shrink-0">
          <Bot className="w-2.5 h-2.5" /> {roleLabel || t('Bot')}
        </Badge>
      );
    default:
      return null;
  }
}
