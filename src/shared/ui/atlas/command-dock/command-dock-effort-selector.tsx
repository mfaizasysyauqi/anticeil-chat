import { Check, ChevronDown, Gauge } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
} from '@/shared/ui/dropdown-menu';
import { cn } from '@/shared/utils/index';
import type { AiEffortLevel } from '@/shared/contracts/atlas-agent/index';
import { AI_EFFORT_OPTIONS, getEffortDisplayName } from '@/shared/api/atlas-agent/ai-model-catalog';
import type { Translator } from './types';

interface CommandDockEffortSelectorProps {
  selectedEffort: AiEffortLevel;
  onSelectEffort: (effort: AiEffortLevel) => void;
  t: Translator;
}

export function CommandDockEffortSelector({
  selectedEffort,
  onSelectEffort,
  t,
}: CommandDockEffortSelectorProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1 px-2 sm:px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-accent/60 rounded-full border border-border/60 transition-colors cursor-pointer select-none"
          title={t('Atur Tingkat Usaha AI')}
        >
          <Gauge className="size-3.5 text-primary shrink-0" />
          <span className="max-w-[60px] sm:max-w-[90px] truncate text-2xs sm:text-xs">
            {getEffortDisplayName(selectedEffort)}
          </span>
          <ChevronDown className="size-3.5 opacity-70 shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="top" sideOffset={8} className="w-64 p-1.5">
        <DropdownMenuLabel className="text-2xs font-semibold text-muted-foreground label-caps px-2 py-1">
          {t('Tingkat Usaha')}
        </DropdownMenuLabel>
        {AI_EFFORT_OPTIONS.map((effort) => {
          const isSelected = effort.id === selectedEffort;
          return (
            <DropdownMenuItem
              key={effort.id}
              onClick={() => onSelectEffort(effort.id)}
              className="group flex items-start gap-2 p-2 rounded-lg cursor-pointer"
            >
              <div className="flex-1 min-w-0">
                <span
                  className={cn(
                    'text-xs font-semibold truncate block',
                    isSelected
                      ? 'text-primary group-data-[highlighted]:text-accent-foreground'
                      : 'text-foreground group-data-[highlighted]:text-accent-foreground',
                  )}
                >
                  {effort.name}
                </span>
                <p className="text-xss text-muted-foreground group-data-[highlighted]:text-accent-foreground/85 line-clamp-1 mt-0.5">
                  {effort.desc}
                </p>
              </div>
              {isSelected && (
                <Check className="size-4 text-primary group-data-[highlighted]:text-accent-foreground shrink-0 mt-0.5" />
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
