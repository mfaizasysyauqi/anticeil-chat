import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sparkles, Key, Cpu, ExternalLink, CheckCircle2, AlertCircle, Globe, Server } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n';
import type { AiModelOption, AiProviderId } from '../types';
import {
  AI_PROVIDERS,
  DEFAULT_GROQ_API_KEY,
  getProviderMeta,
  getStoredGroqConfig,
  getStoredProviderKey,
  getVerifiedModelsForProvider,
  saveStoredGroqConfig,
  verifyAndFilterProviderModels,
} from '../services/ai-storage';

export interface GroqSettingsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfigSaved?: () => void;
}

export function GroqSettingsDialog({
  isOpen,
  onClose,
  onConfigSaved,
}: GroqSettingsDialogProps) {
  const { t } = useTranslation();
  const currentConfig = getStoredGroqConfig();

  const [provider, setProvider] = useState<AiProviderId>(currentConfig.provider || 'groq');
  const [apiKey, setApiKey] = useState(currentConfig.apiKey);
  const [baseUrl, setBaseUrl] = useState(currentConfig.baseUrl || getProviderMeta(currentConfig.provider).defaultBaseUrl);
  const [verifiedModels, setVerifiedModels] = useState<AiModelOption[]>(() =>
    getVerifiedModelsForProvider(currentConfig.provider || 'groq'),
  );
  const [model, setModel] = useState(currentConfig.model);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const providerMeta = getProviderMeta(provider);

  const handleSelectProvider = (nextProvider: AiProviderId) => {
    const nextMeta = getProviderMeta(nextProvider);
    const savedKey = getStoredProviderKey(nextProvider);
    const cachedVerified = getVerifiedModelsForProvider(nextProvider);

    setProvider(nextProvider);
    setApiKey(savedKey);
    setBaseUrl(nextMeta.defaultBaseUrl);
    setVerifiedModels(cachedVerified);
    setModel(cachedVerified[0]?.id || '');
    setTestResult(null);
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);

    const res = await verifyAndFilterProviderModels(provider, apiKey, baseUrl);
    setVerifiedModels(res.models);
    setTestResult({ ok: res.ok, message: res.message });

    if (res.ok) {
      if (!res.models.some((m) => m.id === model)) {
        setModel(res.models[0]?.id || '');
      }
      toast.success(res.message);
    } else {
      setModel('');
      toast.error(res.message);
    }
    setIsTesting(false);
  };

  const handleSave = () => {
    if (verifiedModels.length === 0) {
      toast.error(t('Uji koneksi terlebih dahulu untuk memverifikasi model yang tersedia.'));
      return;
    }
    const chosenModel = verifiedModels.some((m) => m.id === model) ? model : verifiedModels[0].id;
    saveStoredGroqConfig(apiKey, chosenModel, provider, baseUrl);
    toast.success(t('Konfigurasi Mesin AI berhasil disimpan!'));
    onConfigSaved?.();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="md" className="bg-background border border-border p-6 rounded-2xl shadow-2xl max-w-xl">
        <DialogHeader className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/30 flex items-center justify-center text-primary">
              <Sparkles className="w-4 h-4" />
            </div>
            <DialogTitle className="text-base font-bold text-foreground">
              {t('Pengaturan Mesin AI Atlas')}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Pilih provider AI dan uji koneksi untuk memfilter hanya model yang aktif dan berhasil.')}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[65vh] pr-2">
          <div className="space-y-4 py-2">
            {/* Provider Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-primary" />
                {t('Provider AI')}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {AI_PROVIDERS.map((p) => {
                  const active = provider === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectProvider(p.id)}
                      className={`px-2.5 py-2 rounded-lg border text-left text-xs font-semibold transition-all cursor-pointer truncate ${
                        active
                          ? 'border-primary bg-primary/15 text-primary ring-1 ring-primary/40'
                          : 'border-border/60 bg-card/60 text-muted-foreground hover:text-foreground hover:bg-card'
                      }`}
                    >
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Base URL (always shown for Compatible, editable for custom proxies) */}
            {(providerMeta.requiresBaseUrl || baseUrl !== providerMeta.defaultBaseUrl) && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-primary" />
                  {t('Base URL Endpoint')}
                </label>
                <Input
                  type="url"
                  placeholder={providerMeta.defaultBaseUrl}
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  className="font-mono text-xs h-9 bg-card"
                />
              </div>
            )}

            {/* API Key Input */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-primary" />
                  {providerMeta.name} API Key
                </label>
                <a
                  href={providerMeta.docsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] text-primary hover:underline flex items-center gap-1"
                >
                  {providerMeta.docsLabel} <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <Input
                type="password"
                placeholder={providerMeta.keyPlaceholder}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="font-mono text-xs h-9 bg-card"
              />
              {provider === 'groq' && (
                <div className="flex items-center justify-between gap-2 mt-1">
                  <p className="text-[10px] text-muted-foreground truncate">
                    {t('Sistem menyediakan kunci gratis, atau gunakan kunci sendiri (BYOK).')}
                  </p>
                  {apiKey !== DEFAULT_GROQ_API_KEY && (
                    <button
                      type="button"
                      onClick={() => {
                        setApiKey(DEFAULT_GROQ_API_KEY);
                        toast.info(t('Kunci bawaan sistem dipilih'));
                      }}
                      className="text-[10px] text-primary hover:underline font-semibold cursor-pointer shrink-0"
                    >
                      {t('Pakai Default')}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Verified Model Selection (only shows models that passed verification) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-primary" />
                  {t('Model AI Terverifikasi')} ({verifiedModels.length})
                </label>
              </div>

              {verifiedModels.length === 0 ? (
                <div className="p-3 rounded-lg border border-dashed border-border bg-muted/30 text-xs text-muted-foreground">
                  {t('Belum ada model yang terverifikasi untuk provider ini. Masukkan API Key lalu klik "Uji Koneksi & Cek Model" untuk menampilkan model yang berhasil.')}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2">
                  {verifiedModels.map((m) => (
                    <div
                      key={m.id}
                      onClick={() => setModel(m.id)}
                      className={`p-2.5 rounded-lg border text-left cursor-pointer transition-all ${
                        model === m.id
                          ? 'border-primary bg-primary/10 ring-1 ring-primary'
                          : 'border-border/60 hover:bg-card/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground truncate">{m.name}</span>
                        {model === m.id && (
                          <span className="text-[10px] bg-primary/20 text-primary font-bold px-1.5 py-0.5 rounded shrink-0">
                            {t('Dipilih')}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{m.id}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Test Status feedback */}
            {testResult && (
              <div
                className={`p-3 rounded-lg flex items-start gap-2 text-xs ${
                  testResult.ok
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : 'bg-red-500/10 text-red-400 border border-red-500/20'
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="flex items-center justify-between pt-2 border-t border-border/50">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleTestConnection}
            disabled={isTesting}
            className="text-xs h-8 cursor-pointer"
          >
            {isTesting ? t('Menguji & Memfilter...') : t('Uji Koneksi & Cek Model')}
          </Button>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="text-xs h-8 cursor-pointer"
            >
              {t('Tutup')}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              disabled={verifiedModels.length === 0}
              className="text-xs h-8 bg-primary text-primary-foreground font-semibold cursor-pointer"
            >
              {t('Simpan Konfigurasi')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
