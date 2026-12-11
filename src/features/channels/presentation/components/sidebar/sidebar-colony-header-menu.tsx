import React from 'react';
import { Link } from 'react-router-dom';
import {
  Zap,
  UserPlus,
  Settings,
  Webhook,
  Plus,
  Camera,
  Edit2,
  Layers,
  ScrollText,
  ExternalLink,
  FolderPlus,
  Trash2,
  LogOut,
  Shield,
} from 'lucide-react';
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/shared/ui/dropdown-menu';
import { toast } from 'sonner';
import { buildInviteUrl } from '@/features/colonies/api/colonies-api';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import type { ColonySettingsSection } from '@/features/colony-settings/index';

interface SidebarColonyHeaderMenuProps {
  activeColony: Colony | null;
  isOwnerOrAdmin: boolean;
  serverIconQuickInputRef: React.RefObject<HTMLInputElement | null>;
  onOpenServerSettings: (section?: ColonySettingsSection) => void;
  onOpenCreateChannel: (category: string, type?: any) => void;
  onOpenCreateCategory?: () => void;
  onOpenCreateColony?: () => void;
  onOpenDeleteColony?: (colony: Colony) => void;
  onLeaveColony?: (colony: Colony) => void;
  onOpenPrivacy: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function SidebarColonyHeaderMenu({
  activeColony,
  isOwnerOrAdmin,
  serverIconQuickInputRef,
  onOpenServerSettings,
  onOpenCreateChannel,
  onOpenCreateCategory,
  onOpenCreateColony,
  onOpenDeleteColony,
  onLeaveColony,
  onOpenPrivacy,
  t,
}: SidebarColonyHeaderMenuProps) {
  return (
    <DropdownMenuContent align="end" className="w-60">
      {/* Server Picture Action */}
      <DropdownMenuItem
        onClick={() => {
          serverIconQuickInputRef.current?.click();
        }}
        className="cursor-pointer font-medium text-primary focus:text-primary-foreground focus:bg-primary"
      >
        <Camera className="w-4 h-4 mr-2 text-current" /> {t('Ubah Foto Colony')}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      {/* Boost */}
      <DropdownMenuItem
        onClick={() => {
          onOpenServerSettings('boost');
        }}
        className="cursor-pointer font-medium text-primary focus:text-primary-foreground focus:bg-primary"
      >
        <Zap className="w-4 h-4 mr-2 text-current" /> {t('Colony Boost')}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      {/* Invite & Settings */}
      <DropdownMenuItem
        onClick={() => {
          const code = activeColony?.inviteCode;
          if (!code) {
            toast.error(t('Kode undangan colony belum tersedia.'));
            return;
          }
          navigator.clipboard.writeText(buildInviteUrl(code));
          toast.success(t('Link undangan berhasil disalin! 📋'));
        }}
        className="cursor-pointer"
      >
        <UserPlus className="w-4 h-4 mr-2" /> {t('Undang ke Colony')}
      </DropdownMenuItem>
      <DropdownMenuItem
        onClick={() => {
          onOpenServerSettings('profile');
        }}
        className="cursor-pointer"
      >
        <Settings className="w-4 h-4 mr-2" /> {t('Pengaturan Colony')}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      {/* Channel & Category */}
      <DropdownMenuItem onClick={() => onOpenCreateChannel('CHANNELS', 'text')} className="cursor-pointer">
        <Plus className="w-4 h-4 mr-2" /> {t('Buat Channel')}
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => onOpenCreateCategory?.()} className="cursor-pointer">
        <FolderPlus className="w-4 h-4 mr-2" /> {t('Buat Kategori')}
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => onOpenCreateColony?.()} className="cursor-pointer">
        <Layers className="w-4 h-4 mr-2" /> {t('Buat Colony Baru')}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      {/* Notification & Privacy */}
      <DropdownMenuItem
        onClick={() => {
          onOpenServerSettings('audit-log');
        }}
        className="cursor-pointer"
      >
        <ScrollText className="w-4 h-4 mr-2" /> {t('Log Audit Colony')}
      </DropdownMenuItem>
      <DropdownMenuItem
        onClick={() => {
          onOpenServerSettings('integrations');
        }}
        className="cursor-pointer"
      >
        <Webhook className="w-4 h-4 mr-2" /> {t('Integrasi & Bot')}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      {/* Per-server profile */}
      <DropdownMenuItem
        onClick={() => {
          onOpenServerSettings('profile');
        }}
        className="cursor-pointer"
      >
        <Edit2 className="w-4 h-4 mr-2" /> {t('Edit Profil Colony')}
      </DropdownMenuItem>
      {activeColony && activeColony.id !== 'anticeil' && (
        <DropdownMenuItem
          onClick={onOpenPrivacy}
          className="cursor-pointer"
        >
          <Shield className="w-4 h-4 mr-2" /> {t('Pengaturan Privasi')}
        </DropdownMenuItem>
      )}
      <DropdownMenuItem asChild>
        <Link to="/templates" className="flex items-center">
          <ExternalLink className="w-4 h-4 mr-2" /> {t('Jelajahi Marketplace')}
        </Link>
      </DropdownMenuItem>

      {activeColony && activeColony.id !== 'anticeil' && (
        <>
          <DropdownMenuSeparator />
          {isOwnerOrAdmin ? (
            <DropdownMenuItem
              onClick={() => (onOpenDeleteColony ? onOpenDeleteColony(activeColony) : onOpenServerSettings('delete'))}
              className="cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
            >
              <Trash2 className="w-4 h-4 mr-2" /> {t('Hapus Colony')}
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              onClick={() => onLeaveColony?.(activeColony)}
              className="cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
            >
              <LogOut className="w-4 h-4 mr-2" /> {t('Tinggalkan Colony')}
            </DropdownMenuItem>
          )}
        </>
      )}
    </DropdownMenuContent>
  );
}
