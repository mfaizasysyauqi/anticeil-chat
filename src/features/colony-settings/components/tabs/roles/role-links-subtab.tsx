import React from 'react';
import { Trash2 } from 'lucide-react';
import {
  SettingsButton,
  SettingsListCard,
  SettingsListRow,
  SettingsCard,
} from '@/components/ui/settings-ui';
import { toast } from 'sonner';

export interface RoleLinksSubtabProps {
  requirements: Array<{ id: string; platform: string; condition: string }>;
  setRequirements: React.Dispatch<React.SetStateAction<Array<{ id: string; platform: string; condition: string }>>>;
  isAddingRequirement: boolean;
  setIsAddingRequirement: (val: boolean) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function RoleLinksSubtab({
  requirements,
  setRequirements,
  isAddingRequirement,
  setIsAddingRequirement,
  t,
}: RoleLinksSubtabProps) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-bold text-foreground">
          {t('Create Linked Role')}
        </h3>
        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
          {t(
            'Linking a connection or app requires members to connect their accounts before being added to the role.',
          )}{' '}
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              toast.info(t('Linked roles require verified third-party connections.'));
            }}
            className="text-primary hover:underline font-semibold"
          >
            {t('Learn more about Linked Roles.')}
          </a>
        </p>
      </div>

      <div>
        <SettingsButton
          variant="primary"
          size="default"
          onClick={() => setIsAddingRequirement(true)}
          className="w-full h-10"
        >
          {t('Add requirement')}
        </SettingsButton>
      </div>

      {requirements.length > 0 && (
        <div className="space-y-2 pt-2">
          <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
            {t('Active Requirements')} ({requirements.length})
          </span>
          <SettingsListCard>
            {requirements.map((req) => (
              <SettingsListRow key={req.id} className="p-3">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm">🔗</span>
                  <div>
                    <span className="text-xs font-bold text-foreground block">
                      {req.platform}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {req.condition}
                    </span>
                  </div>
                </div>
                <SettingsButton
                  variant="ghost"
                  size="icon-sm"
                  onClick={() =>
                    setRequirements((prev) =>
                      prev.filter((r) => r.id !== req.id),
                    )
                  }
                  className="hover:text-destructive hover:border-destructive/40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </SettingsButton>
              </SettingsListRow>
            ))}
          </SettingsListCard>
        </div>
      )}

      {isAddingRequirement && (
        <SettingsCard padding="md" className="space-y-3">
          <span className="text-xs font-bold text-foreground block">
            {t('Pilih Platform Konektor')}
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {[
              { name: 'Steam', cond: 'Steam account verified (> 1 game)' },
              { name: 'Spotify', cond: 'Spotify connected' },
              { name: 'GitHub', cond: 'GitHub account (> 5 followers)' },
              { name: 'YouTube', cond: 'YouTube channel verified' },
              { name: 'Reddit', cond: 'Reddit account karma > 50' },
              { name: 'X / Twitter', cond: 'X account followers > 10' },
            ].map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => {
                  setRequirements((prev) => [
                    ...prev,
                    {
                      id: `req_${Date.now()}`,
                      platform: p.name,
                      condition: p.cond,
                    },
                  ]);
                  setIsAddingRequirement(false);
                  toast.success(
                    t('Persyaratan {{platform}} berhasil ditambahkan!', { platform: p.name }),
                  );
                }}
                className="p-2.5 rounded-lg border border-border bg-transparent hover:border-primary/60 text-xs font-semibold text-left transition-colors cursor-pointer"
              >
                <span className="text-foreground block">{p.name}</span>
                <span className="text-[10px] text-muted-foreground truncate block">
                  {p.cond}
                </span>
              </button>
            ))}
          </div>
          <div className="pt-1 flex justify-end">
            <SettingsButton
              variant="ghost"
              size="xs"
              onClick={() => setIsAddingRequirement(false)}
            >
              {t('Batal')}
            </SettingsButton>
          </div>
        </SettingsCard>
      )}
    </div>
  );
}
