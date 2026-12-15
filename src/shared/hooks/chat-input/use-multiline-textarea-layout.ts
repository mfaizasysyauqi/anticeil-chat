import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

export function useMultilineTextareaLayout({
  textareaRef,
  actionsRef,
  text,
  fixTextareaHeight,
}: {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  actionsRef: RefObject<HTMLDivElement | null>;
  text: string;
  fixTextareaHeight: () => void;
}) {
  const [isMultiline, setIsMultiline] = useState(false);
  const canvasContextRef = useRef<CanvasRenderingContext2D | null>(null);
  const isMultilineRef = useRef(false);
  const heightFixPendingRef = useRef(false);
  const measureMultilineRef = useRef<(() => void) | null>(null);

  const measureMultiline = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    if (heightFixPendingRef.current) {
      heightFixPendingRef.current = false;
      fixTextareaHeight();
      return;
    }

    const applyMultiline = (next: boolean) => {
      if (next === isMultilineRef.current) return;
      isMultilineRef.current = next;
      heightFixPendingRef.current = true;
      setIsMultiline(next);
    };

    const row = textarea.parentElement;
    const actionsWidth = actionsRef.current?.offsetWidth ?? 0;
    const firstVisibleChild = row
      ? Array.from(row.children).find((child) => child.getBoundingClientRect().width > 0)
      : undefined;
    const firstVisibleWidth = firstVisibleChild?.getBoundingClientRect().width ?? 0;
    if (!row || row.clientWidth === 0 || actionsWidth === 0 || firstVisibleWidth === 0) {
      applyMultiline(text.split('\n').length > 1);
      return;
    }

    const gap = Number.parseFloat(window.getComputedStyle(row).columnGap) || 0;
    const textareaStyle = window.getComputedStyle(textarea);
    const textareaPaddingX =
      (Number.parseFloat(textareaStyle.paddingLeft) || 0) +
      (Number.parseFloat(textareaStyle.paddingRight) || 0);
    const narrowTextWidth =
      row.clientWidth - firstVisibleWidth - actionsWidth - gap * 2 - textareaPaddingX;

    if (!text) {
      applyMultiline(false);
      return;
    }
    if (narrowTextWidth < 40) {
      applyMultiline(true);
      return;
    }

    if (!canvasContextRef.current) {
      canvasContextRef.current = document.createElement('canvas').getContext('2d');
    }
    const context = canvasContextRef.current;
    if (!context) {
      applyMultiline(text.split('\n').length > 1);
      return;
    }
    context.font = `${textareaStyle.fontWeight} ${textareaStyle.fontSize} ${textareaStyle.fontFamily}`;
    applyMultiline(countWrappedLines({ text, maxWidth: narrowTextWidth, context }) > 1);
  };

  useLayoutEffect(() => {
    measureMultilineRef.current = measureMultiline;
  });

  useLayoutEffect(() => {
    measureMultiline();
  });

  useEffect(() => {
    const handleResize = () => measureMultilineRef.current?.();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return isMultiline;
}

function countWrappedLines({
  text,
  maxWidth,
  context,
}: {
  text: string;
  maxWidth: number;
  context: CanvasRenderingContext2D;
}) {
  if (maxWidth <= 0) return text.split('\n').length;
  const spaceWidth = context.measureText(' ').width;
  let lines = 0;
  for (const segment of text.split('\n')) {
    const words = segment.split(/ +/).filter(Boolean);
    if (words.length === 0) {
      lines += 1;
      continue;
    }
    let segmentLines = 1;
    let lineWidth = 0;
    for (const word of words) {
      let wordWidth = context.measureText(word).width;
      const neededWidth = lineWidth === 0 ? wordWidth : lineWidth + spaceWidth + wordWidth;
      if (neededWidth <= maxWidth) {
        lineWidth = neededWidth;
        continue;
      }
      if (lineWidth > 0) {
        segmentLines += 1;
      }
      if (wordWidth > maxWidth) {
        const chunks = Math.ceil(wordWidth / maxWidth);
        segmentLines += chunks - 1;
        wordWidth -= (chunks - 1) * maxWidth;
      }
      lineWidth = wordWidth;
    }
    lines += segmentLines;
  }
  return lines;
}
