import { useEffect } from 'react';

const LINE_HEIGHT_PX = 20;
const PADDING_PX = 16;
const MAX_LINES = 7;
const MIN_HEIGHT_PX = 36;

export function useAutoResizeTextarea({
  textareaRef,
  value,
}: {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  value: string;
}) {
  useEffect(() => {
    const adjustTextareaHeight = () => {
      const textarea = textareaRef.current;
      if (!textarea) return;

      if (!value) {
        textarea.style.height = `${MIN_HEIGHT_PX}px`;
        textarea.style.overflowY = 'hidden';
        return;
      }

      textarea.style.height = 'auto';
      const scrollHeight = textarea.scrollHeight;
      const maxHeight = LINE_HEIGHT_PX * MAX_LINES + PADDING_PX;

      if (scrollHeight > maxHeight) {
        textarea.style.height = `${maxHeight}px`;
        textarea.style.overflowY = 'auto';
      } else {
        textarea.style.height = `${Math.max(MIN_HEIGHT_PX, scrollHeight)}px`;
        textarea.style.overflowY = 'hidden';
      }
    };

    adjustTextareaHeight();
    window.addEventListener('resize', adjustTextareaHeight);
    return () => window.removeEventListener('resize', adjustTextareaHeight);
  }, [value, textareaRef]);
}
