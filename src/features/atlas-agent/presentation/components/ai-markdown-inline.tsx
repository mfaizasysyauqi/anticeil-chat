import React from 'react';
import { sanitizeHref } from '@/shared/utils/index';

export function renderInlineMarkdown(text: string): React.ReactNode[] {
  if (!text) return [];

  const parts: React.ReactNode[] = [];
  const regex =
    /(<br\s*\/?>|<strong>[\s\S]*?<\/strong>|<b>[\s\S]*?<\/b>|<em>[\s\S]*?<\/em>|<i>[\s\S]*?<\/i>|<code>[\s\S]*?<\/code>|\*\*.*?\*\*|~~.*?~~|`.*?`|\[.*?\]\(.*?\)|\*.*?\*|@[a-zA-Z0-9_]+|#[a-zA-Z0-9_-]+|https?:\/\/[^\s]+)/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.substring(lastIndex, match.index));
    }
    const token = match[0];

    if (/^<br\s*\/?>$/i.test(token)) {
      parts.push(<br key={`br-${match.index}`} />);
    } else if (/^<strong>([\s\S]*?)<\/strong>$/i.test(token) || /^<b>([\s\S]*?)<\/b>$/i.test(token)) {
      const inner = token.replace(/^<(?:strong|b)>/i, '').replace(/<\/(?:strong|b)>$/i, '');
      parts.push(
        <strong key={`str-${match.index}`} className="font-bold text-foreground">
          {renderInlineMarkdown(inner)}
        </strong>
      );
    } else if (/^<em>([\s\S]*?)<\/em>$/i.test(token) || /^<i>([\s\S]*?)<\/i>$/i.test(token)) {
      const inner = token.replace(/^<(?:em|i)>/i, '').replace(/<\/(?:em|i)>$/i, '');
      parts.push(
        <em key={`em-${match.index}`} className="italic text-foreground/90">
          {renderInlineMarkdown(inner)}
        </em>
      );
    } else if (/^<code>([\s\S]*?)<\/code>$/i.test(token)) {
      const inner = token.replace(/^<code>/i, '').replace(/<\/code>$/i, '');
      parts.push(
        <code
          key={`code-${match.index}`}
          className="px-1.5 py-0.5 rounded-md bg-muted font-mono text-2xs text-primary border border-border/40 inline-block align-baseline font-medium"
        >
          {inner}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      parts.push(
        <strong key={`b-${match.index}`} className="font-bold text-foreground">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('~~') && token.endsWith('~~') && token.length > 4) {
      parts.push(
        <del key={`del-${match.index}`} className="line-through text-muted-foreground">
          {token.slice(2, -2)}
        </del>
      );
    } else if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      parts.push(
        <code
          key={`c-${match.index}`}
          className="px-1.5 py-0.5 rounded-md bg-muted font-mono text-2xs text-primary border border-border/40 inline-block align-baseline font-medium"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[') && token.includes('](') && token.endsWith(')')) {
      const splitIdx = token.indexOf('](');
      const label = token.slice(1, splitIdx);
      const url = token.slice(splitIdx + 2, -1);
      const safeHref = sanitizeHref(url);
      if (safeHref) {
        parts.push(
          <a
            key={`a-${match.index}`}
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-2 hover:opacity-80 font-medium"
          >
            {label}
          </a>
        );
      } else {
        parts.push(label);
      }
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      parts.push(
        <em key={`i-${match.index}`} className="italic text-foreground/90">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('@') && token.length > 1) {
      parts.push(
        <span
          key={`mention-${match.index}`}
          className="px-1.5 py-0.5 rounded-md bg-primary/15 text-primary font-medium text-2xs inline-flex items-center align-baseline hover:bg-primary/25 transition-colors"
        >
          {token}
        </span>
      );
    } else if (token.startsWith('#') && token.length > 1 && !token.includes(' ')) {
      parts.push(
        <span
          key={`channel-${match.index}`}
          className="px-1.5 py-0.5 rounded-md bg-muted text-foreground/90 font-medium text-2xs inline-flex items-center align-baseline border border-border/40"
        >
          {token}
        </span>
      );
    } else if (token.startsWith('http')) {
      const safeTokenHref = sanitizeHref(token);
      if (safeTokenHref) {
        parts.push(
          <a
            key={`url-${match.index}`}
            href={safeTokenHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-2 hover:opacity-80"
          >
            {token}
          </a>
        );
      } else {
        parts.push(token);
      }
    } else {
      parts.push(token);
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }

  return parts;
}
