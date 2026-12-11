import { cn } from '@/shared/utils/index';
import { renderInlineMarkdown } from '@/features/atlas-agent/presentation/components/ai-markdown-inline';

export function isPotentialTableRow(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.includes('|') && !trimmed.startsWith('```');
}

export function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') || !trimmed.includes('-')) return false;
  let s = trimmed;
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  const parts = s.split('|');
  return parts.length >= 1 && parts.every((p) => /^[\s:-]+$/.test(p) && p.includes('-'));
}

export function splitTableCells(rowLine: string): string[] {
  let trimmed = rowLine.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);

  const cells: string[] = [];
  let current = '';
  let escaped = false;

  for (let i = 0; i < trimmed.length; i++) {
    const char = trimmed[i];
    if (char === '\\' && !escaped) {
      escaped = true;
    } else if (char === '|' && !escaped) {
      cells.push(current.trim());
      current = '';
    } else {
      if (escaped) {
        current += '\\';
        escaped = false;
      }
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function getColumnAlignments(separatorLine: string): Array<'left' | 'center' | 'right'> {
  const cells = splitTableCells(separatorLine);
  return cells.map((cell) => {
    const trimmed = cell.trim();
    const starts = trimmed.startsWith(':');
    const ends = trimmed.endsWith(':');
    if (starts && ends) return 'center';
    if (ends) return 'right';
    return 'left';
  });
}

interface MarkdownTableProps {
  headers: string[];
  alignments: Array<'left' | 'center' | 'right'>;
  rows: string[][];
}

export function MarkdownTable({ headers, alignments, rows }: MarkdownTableProps) {
  return (
    <div className="my-3 w-full overflow-x-auto rounded-xl border border-border/80 bg-surface-elevated shadow-xs custom-scrollbar">
      <table className="w-full text-xs text-left border-collapse min-w-[340px]">
        <thead>
          <tr className="border-b border-border/80 bg-muted/60">
            {headers.map((h, idx) => (
              <th
                key={`th-${idx}`}
                className={cn(
                  'px-3.5 py-2.5 font-bold text-foreground text-xs select-none',
                  alignments[idx] === 'center' && 'text-center',
                  alignments[idx] === 'right' && 'text-right'
                )}
              >
                {renderInlineMarkdown(h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/40">
          {rows.map((row, rIdx) => (
            <tr
              key={`tr-${rIdx}`}
              className="transition-colors hover:bg-muted/20 even:bg-muted/10"
            >
              {row.map((cell, cIdx) => (
                <td
                  key={`td-${rIdx}-${cIdx}`}
                  className={cn(
                    'px-3.5 py-2.5 align-top text-foreground/90 leading-relaxed text-xs break-words',
                    alignments[cIdx] === 'center' && 'text-center',
                    alignments[cIdx] === 'right' && 'text-right'
                  )}
                >
                  {renderInlineMarkdown(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
