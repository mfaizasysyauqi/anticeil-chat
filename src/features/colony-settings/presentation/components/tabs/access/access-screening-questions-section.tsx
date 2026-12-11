import { HelpCircle, Plus, Trash2 } from 'lucide-react';
import {
  SettingsButton,
  SettingsCard,
  SettingsEmptyState,
  SettingsInput,
} from '@/shared/ui/settings-ui';
import { cn } from '@/shared/utils/index';

interface AccessScreeningQuestionsSectionProps {
  newQuestionInput: string;
  onNewQuestionInputChange: (value: string) => void;
  onAddQuestion: () => void;
  screeningQuestions: Array<{ id: string; question: string; required?: boolean }>;
  onToggleQuestionRequired: (id: string) => void;
  onRemoveQuestion: (id: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function AccessScreeningQuestionsSection({
  newQuestionInput,
  onNewQuestionInputChange,
  onAddQuestion,
  screeningQuestions,
  onToggleQuestionRequired,
  onRemoveQuestion,
  t,
}: AccessScreeningQuestionsSectionProps) {
  return (
    <>
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-primary" />
            <span>{t('Screening Questions (Pertanyaan Seleksi Masuk)')}</span>
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t('Pertanyaan yang wajib dijawab calon anggota sebelum mengajukan permohonan bergabung.')}
          </p>
        </div>
      </div>

      <SettingsCard padding="md" className="space-y-3">
        <div className="flex items-center gap-2">
          <SettingsInput
            value={newQuestionInput}
            onChange={(e) => onNewQuestionInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onAddQuestion();
              }
            }}
            placeholder={t('Contoh: Mengapa kamu tertarik bergabung dengan kami?')}
          />
          <SettingsButton
            variant="primary"
            size="default"
            onClick={onAddQuestion}
            disabled={!newQuestionInput.trim()}
            className="shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('Tambah')}</span>
          </SettingsButton>
        </div>

        <div className="space-y-2 pt-2">
          {screeningQuestions.length === 0 ? (
            <SettingsEmptyState
              className="py-5"
              description={t('Belum ada pertanyaan seleksi. Tambahkan pertanyaan di atas.')}
            />
          ) : (
            screeningQuestions.map((q, idx) => (
              <div
                key={q.id || idx}
                className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-border bg-transparent hover:border-foreground/45 transition-colors group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xs font-bold text-muted-foreground font-mono shrink-0">
                    Q{idx + 1}.
                  </span>
                  <span className="text-xs text-foreground font-medium truncate">
                    {q.question}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleQuestionRequired(q.id)}
                    className={cn(
                      'text-xss px-2 py-0.5 rounded border bg-transparent transition-colors cursor-pointer',
                      q.required
                        ? 'border-primary/60 text-primary font-semibold'
                        : 'border-border text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {q.required ? t('Wajib') : t('Opsional')}
                  </button>
                  <SettingsButton
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => onRemoveQuestion(q.id)}
                    className="hover:text-destructive hover:border-destructive/40"
                    title={t('Hapus pertanyaan')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </SettingsButton>
                </div>
              </div>
            ))
          )}
        </div>
      </SettingsCard>
    </>
  );
}
