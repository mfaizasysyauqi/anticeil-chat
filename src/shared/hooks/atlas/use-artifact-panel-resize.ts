import { useEffect, useState } from 'react';

const STORAGE_KEY = 'anticeil_ai_custom_artifact_width';
const LEGACY_STORAGE_KEY = 'anticeil_ai_artifact_width';
const MIN_ARTIFACT_WIDTH = 320;
const MAX_ARTIFACT_WIDTH = 1600;

export function useArtifactPanelResize(workspaceRef: React.RefObject<HTMLDivElement | null>) {
  const [artifactWidth, setArtifactWidth] = useState<number | null>(() => {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const val = parseInt(saved, 10);
        if (!isNaN(val) && val >= MIN_ARTIFACT_WIDTH && val <= MAX_ARTIFACT_WIDTH) return val;
      }
    } catch {}
    return null;
  });
  const [isResizingArtifact, setIsResizingArtifact] = useState(false);

  const handleArtifactResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    if (artifactWidth === null && workspaceRef.current) {
      const currentArtifactPx = Math.round(workspaceRef.current.getBoundingClientRect().width * 0.5);
      setArtifactWidth(currentArtifactPx);
    }
    setIsResizingArtifact(true);
  };

  const handleArtifactResizeReset = () => {
    setArtifactWidth(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {}
  };

  useEffect(() => {
    if (!isResizingArtifact) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!workspaceRef.current) return;
      const rect = workspaceRef.current.getBoundingClientRect();
      const maxWidth = Math.max(rect.width - 340, MIN_ARTIFACT_WIDTH);
      const newWidth = Math.min(Math.max(rect.right - e.clientX, MIN_ARTIFACT_WIDTH), maxWidth);
      setArtifactWidth(newWidth);
    };

    const handleMouseUp = () => {
      setIsResizingArtifact(false);
      setArtifactWidth((current) => {
        if (current !== null) {
          try {
            localStorage.setItem(STORAGE_KEY, String(current));
          } catch {}
        }
        return current;
      });
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizingArtifact, workspaceRef]);

  useEffect(() => {
    const handleWindowResize = () => {
      if (!workspaceRef.current) return;
      const rect = workspaceRef.current.getBoundingClientRect();
      const maxAllowed = Math.max(rect.width - 340, MIN_ARTIFACT_WIDTH);
      setArtifactWidth((prev) => (prev !== null ? Math.min(prev, maxAllowed) : null));
    };
    window.addEventListener('resize', handleWindowResize);
    return () => window.removeEventListener('resize', handleWindowResize);
  }, [workspaceRef]);

  return {
    artifactWidth,
    isResizingArtifact,
    handleArtifactResizeStart,
    handleArtifactResizeReset,
  };
}
