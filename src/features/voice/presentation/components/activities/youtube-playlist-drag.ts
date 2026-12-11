import React, { useState, useRef } from 'react';
import type { YouTubeVideoItem } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';

export interface UseYouTubePlaylistDragParams {
  canEdit: boolean;
  playlist: YouTubeVideoItem[];
  onReorderPlaylist?: (newPlaylist: YouTubeVideoItem[]) => void;
}

export interface YouTubePlaylistDrag {
  draggedIndex: number | null;
  dragOverIndex: number | null;
  menuOpenIndex: number | null;
  setMenuOpenIndex: React.Dispatch<React.SetStateAction<number | null>>;
  handlePointerDown: (e: React.PointerEvent, index: number) => void;
  handlePointerMove: (e: React.PointerEvent) => void;
  handlePointerUp: (e: React.PointerEvent) => void;
  handlePointerCancel: (e: React.PointerEvent) => void;
  handleDragStart: (e: React.DragEvent, index: number) => void;
  handleDragEnter: (e: React.DragEvent, index: number) => void;
  handleDragOver: (e: React.DragEvent, index: number) => void;
  handleDrop: (e: React.DragEvent, targetIndex: number) => void;
  handleDragEnd: () => void;
  handleMoveItem: (fromIndex: number, direction: 'up' | 'down') => void;
}

export function useYouTubePlaylistDrag({
  canEdit,
  playlist,
  onReorderPlaylist,
}: UseYouTubePlaylistDragParams): YouTubePlaylistDrag {
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [menuOpenIndex, setMenuOpenIndex] = useState<number | null>(null);

  // Pointer event tracking for desktop app & webview where HTML5 drag/drop is blocked
  const isPointerDraggingRef = useRef(false);
  const pointerStartIndexRef = useRef<number | null>(null);

  const handlePointerDown = (e: React.PointerEvent, index: number) => {
    if (!canEdit || e.button !== 0) return;
    e.stopPropagation();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch (_) {}
    isPointerDraggingRef.current = true;
    pointerStartIndexRef.current = index;
    setDraggedIndex(index);
    setDragOverIndex(index);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isPointerDraggingRef.current || pointerStartIndexRef.current === null) return;
    const element = document.elementFromPoint(e.clientX, e.clientY);
    const card = element?.closest('[data-playlist-index]') as HTMLElement | null;
    if (card && card.dataset.playlistIndex !== undefined) {
      const targetIdx = parseInt(card.dataset.playlistIndex, 10);
      if (!isNaN(targetIdx) && targetIdx !== dragOverIndex) {
        setDragOverIndex(targetIdx);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isPointerDraggingRef.current) return;
    isPointerDraggingRef.current = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch (_) {}

    const fromIdx = pointerStartIndexRef.current;
    const toIdx = dragOverIndex;
    if (fromIdx !== null && toIdx !== null && fromIdx !== toIdx) {
      const updated = [...playlist];
      const [moved] = updated.splice(fromIdx, 1);
      updated.splice(toIdx, 0, moved);
      onReorderPlaylist?.(updated);
    }

    pointerStartIndexRef.current = null;
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handlePointerCancel = (e: React.PointerEvent) => {
    if (!isPointerDraggingRef.current) return;
    isPointerDraggingRef.current = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch (_) {}
    pointerStartIndexRef.current = null;
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  // HTML5 Drag & Drop handlers (with fallback)
  const handleDragStart = (e: React.DragEvent, index: number) => {
    if (!canEdit) return;
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleDragEnter = (e: React.DragEvent, index: number) => {
    if (!canEdit) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    if (!canEdit) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    e.stopPropagation();
    const fromIndexStr = e.dataTransfer.getData('text/plain');
    const fromIndex = draggedIndex !== null ? draggedIndex : parseInt(fromIndexStr, 10);
    if (isNaN(fromIndex) || fromIndex === targetIndex) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }

    const updated = [...playlist];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(targetIndex, 0, moved);

    setDraggedIndex(null);
    setDragOverIndex(null);
    onReorderPlaylist?.(updated);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleMoveItem = (fromIndex: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1;
    if (targetIndex < 0 || targetIndex >= playlist.length) return;
    const updated = [...playlist];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(targetIndex, 0, moved);
    onReorderPlaylist?.(updated);
  };

  return {
    draggedIndex,
    dragOverIndex,
    menuOpenIndex,
    setMenuOpenIndex,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
    handleDragStart,
    handleDragEnter,
    handleDragOver,
    handleDrop,
    handleDragEnd,
    handleMoveItem,
  };
}
