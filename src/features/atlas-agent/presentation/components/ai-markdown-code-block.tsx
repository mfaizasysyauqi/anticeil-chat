import { useState } from 'react';
import { Copy, Check, Eye } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import type { AiArtifact } from '@/features/atlas-agent/domain/entities/index';

interface CodeBlockProps {
  language: string;
  code: string;
  onOpenAsArtifact?: (artifact: AiArtifact) => void;
}

export function CodeBlock({ language, code, onOpenAsArtifact }: CodeBlockProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenArtifact = () => {
    const lang = (language || 'code').toLowerCase();
    const isHtml = lang === 'html';
    const isSvg = lang === 'svg';
    const isReact = lang === 'jsx' || lang === 'tsx' || lang === 'react';

    const art: AiArtifact = {
      id: `code_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      identifier: `code_${Date.now()}`,
      type: isHtml
        ? 'text/html'
        : isSvg
        ? 'image/svg+xml'
        : isReact
        ? 'application/vnd.ant.react'
        : 'application/vnd.ant.code',
      title: isHtml
        ? t('HTML Web App')
        : isSvg
        ? t('SVG Vector Graphic')
        : t('Cuplikan Kode {{lang}}', { lang: (language || 'code').toUpperCase() }),
      language: lang,
      content: code,
      createdAt: new Date().toISOString(),
    };
    onOpenAsArtifact?.(art);
  };

  const canBeArtifact =
    code.trim().length > 30 ||
    ['html', 'svg', 'react', 'jsx', 'tsx', 'mermaid', 'python', 'javascript'].includes(
      (language || '').toLowerCase()
    );

  return (
    <div className="my-2.5 rounded-xl border border-border/80 bg-surface-elevated overflow-hidden shadow-md text-xs">
      <div className="flex items-center justify-between px-3 py-1.5 bg-muted/40 border-b border-border/50 text-muted-foreground text-2xs font-mono select-none">
        <span className="uppercase font-semibold tracking-wider text-primary">{language || 'code'}</span>
        <div className="flex items-center gap-2.5">
          {canBeArtifact && onOpenAsArtifact && (
              <button
                type="button"
                onClick={handleOpenArtifact}
                className="flex items-center gap-1 text-primary hover:text-primary/80 transition-colors cursor-pointer"
                title={t('Buka dan Pratinjau sebagai Artifact')}
              >
                <Eye className="w-3 h-3" />
                <span>{t('Artifact')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1 hover:text-foreground transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3 h-3 text-success-text" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? t('Tersalin') : t('Salin')}</span>
            </button>
        </div>
      </div>
      <pre className="p-3 overflow-x-auto custom-scrollbar font-mono text-2xs leading-relaxed text-foreground">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export type { CodeBlockProps };
