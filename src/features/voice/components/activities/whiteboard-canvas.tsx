import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Socket } from 'socket.io-client';
import { Trash2, Users, Palette } from 'lucide-react';
import { Excalidraw } from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import { ColonyChannel } from '@/chat/chat-types';
import { toast } from 'sonner';

export interface WhiteboardCanvasProps {
  channel: ColonyChannel;
  socket: Socket | null;
  currentUser?: any;
  currentUserName?: string;
  participants?: any[];
}

export function WhiteboardCanvas({
  channel,
  socket,
  currentUser,
  currentUserName = 'You',
  participants = [],
}: WhiteboardCanvasProps) {
  const [excalidrawAPI, setExcalidrawAPI] = useState<any>(null);
  const isRemoteUpdatingRef = useRef(false);
  const broadcastDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastElementsHashRef = useRef<string>('');
  const [isSynced, setIsSynced] = useState(true);
  const [bgColor, setBgColor] = useState<string>('#121212');
  const [showBgPicker, setShowBgPicker] = useState(false);

  const BG_PRESETS = [
    { label: 'Obsidian', hex: '#121212' },
    { label: 'Pitch Black', hex: '#09090b' },
    { label: 'Deep Slate', hex: '#0f172a' },
    { label: 'Midnight Violet', hex: '#1a1625' },
    { label: 'Pure White', hex: '#ffffff' },
    { label: 'Cool Paper', hex: '#f8fafc' },
    { label: 'Warm Note', hex: '#fefce8' },
    { label: 'Mint Paper', hex: '#f0fdf4' },
  ];

  const isLightHex = (hex: string) => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return false;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 > 140;
  };

  const canvasTheme = isLightHex(bgColor) ? 'light' : 'dark';
  const isLightCanvas = canvasTheme === 'light';
  const controlSurfaceClass = isLightCanvas
    ? 'bg-[#ececf4]/95 hover:bg-[#e2e2ee] border border-black/10 text-[#1b1b1f] shadow-xs'
    : 'bg-[#232329] hover:bg-[#2c2c34] border border-white/10 text-zinc-200 shadow-sm';
  const iconMutedClass = isLightCanvas ? 'text-[#5b5b66]' : 'text-zinc-400';

  const handleChangeBgColor = (hex: string) => {
    setBgColor(hex);
    if (excalidrawAPI) {
      excalidrawAPI.updateScene({
        appState: {
          viewBackgroundColor: 'transparent',
        },
      });
    }
  };

  // Simple fast element hash to prevent sending identical scenes
  const computeElementsHash = (elements: readonly any[]) => {
    let hash = elements.length.toString();
    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      hash += `|${el.id}:${el.version}:${el.x}:${el.y}`;
    }
    return hash;
  };

  // Socket Activity Sync Events for Excalidraw
  useEffect(() => {
    if (!socket) return;

    const handleWhiteboardSocketEvent = (data: {
      channelId?: string;
      action: string;
      payload?: any;
    }) => {
      if (!data) return;
      if (data.channelId && data.channelId !== channel.id) return;

      if (data.action === 'EXCALIDRAW_SYNC') {
        const { elements, senderId, senderName } = data.payload || {};
        if (senderId && (senderId === currentUser?.id || senderId === socket.id)) return;

        if (Array.isArray(elements) && excalidrawAPI) {
          isRemoteUpdatingRef.current = true;
          excalidrawAPI.updateScene({ elements });
          lastElementsHashRef.current = computeElementsHash(elements);
          setIsSynced(true);

          setTimeout(() => {
            isRemoteUpdatingRef.current = false;
          }, 100);
        }
      } else if (data.action === 'EXCALIDRAW_CLEAR') {
        const { senderId, senderName } = data.payload || {};
        if (senderId && (senderId === currentUser?.id || senderId === socket.id)) return;

        if (excalidrawAPI) {
          isRemoteUpdatingRef.current = true;
          excalidrawAPI.resetScene();
          lastElementsHashRef.current = '';
          toast.info(`${senderName || 'Rekan'} telah membersihkan papan tulis`);
          setTimeout(() => {
            isRemoteUpdatingRef.current = false;
          }, 100);
        }
      } else if (data.action === 'EXCALIDRAW_QUERY_STATE') {
        // Newly joined peer requests current whiteboard scene
        if (excalidrawAPI) {
          const currentElements = excalidrawAPI.getSceneElements() || [];
          if (currentElements.length > 0) {
            socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
              channelId: channel.id,
              action: 'EXCALIDRAW_SYNC',
              payload: {
                elements: currentElements,
                senderId: currentUser?.id || socket.id,
                senderName: currentUserName,
              },
            });
          }
        }
      }
    };

    socket.on('COMMUNITY_CALL_ACTIVITY_EVENT', handleWhiteboardSocketEvent);

    // Query active state when opening whiteboard
    socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId: channel.id,
      action: 'EXCALIDRAW_QUERY_STATE',
    });

    return () => {
      socket.off('COMMUNITY_CALL_ACTIVITY_EVENT', handleWhiteboardSocketEvent);
    };
  }, [socket, channel.id, excalidrawAPI, currentUser?.id, currentUserName]);

  // Handle local change and broadcast to room
  const handleChange = useCallback(
    (elements: readonly any[]) => {
      if (isRemoteUpdatingRef.current) return;
      if (!socket) return;

      const newHash = computeElementsHash(elements);
      if (newHash === lastElementsHashRef.current) return;
      lastElementsHashRef.current = newHash;

      setIsSynced(false);

      if (broadcastDebounceRef.current) {
        clearTimeout(broadcastDebounceRef.current);
      }

      broadcastDebounceRef.current = setTimeout(() => {
        socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
          channelId: channel.id,
          action: 'EXCALIDRAW_SYNC',
          payload: {
            elements: [...elements],
            senderId: currentUser?.id || socket.id,
            senderName: currentUserName,
          },
        });
        setIsSynced(true);
      }, 80);
    },
    [socket, channel.id, currentUser?.id, currentUserName],
  );

  // Clear board action
  const handleClearBoard = () => {
    if (!excalidrawAPI) return;
    excalidrawAPI.resetScene();
    lastElementsHashRef.current = '';

    socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId: channel.id,
      action: 'EXCALIDRAW_CLEAR',
      payload: {
        senderId: currentUser?.id || socket?.id,
        senderName: currentUserName,
      },
    });

    toast.success('Papan tulis berhasil dibersihkan');
  };

  return (
    <div
      className="h-full w-full min-h-0 flex flex-col select-none relative overflow-hidden rounded-none border-0 jamspace-whiteboard transition-colors duration-150"
      style={{ backgroundColor: bgColor }}
    >
      <style>{`
        .jamspace-whiteboard .excalidraw,
        .jamspace-whiteboard .excalidraw .excalidraw-canvas-container {
          background-color: transparent !important;
          --view-background-color: transparent !important;
        }
      `}</style>
      {/* ── Excalidraw Full Collaborative Canvas ────────────────────── */}
      <div className="flex-1 w-full h-full min-h-0 relative excalidraw-container rounded-none border-0">
        {/* Active Users Badge next to Excalidraw Burger Menu */}
        <div
          className={`absolute top-4 left-16 z-10 h-9 px-2.5 rounded-lg text-xs font-medium flex items-center gap-1.5 pointer-events-none transition-colors ${controlSurfaceClass}`}
          title={isSynced ? 'Realtime Synced' : 'Syncing...'}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${isSynced ? 'bg-emerald-500' : 'bg-amber-400 animate-pulse'}`}
          />
          <Users className={`w-3.5 h-3.5 ${iconMutedClass}`} />
          <span>{participants.length + 1} Aktif</span>
        </div>

        <Excalidraw
          excalidrawAPI={(api) => setExcalidrawAPI(api)}
          onChange={handleChange}
          theme={canvasTheme}
          initialData={{
            appState: {
              viewBackgroundColor: 'transparent',
            },
          }}
          renderTopRightUI={() => (
            <div className="flex items-center gap-2 relative">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowBgPicker((v) => !v)}
                  className={`h-9 px-2.5 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${controlSurfaceClass}`}
                  title="Ubah Warna Latar Kanvas"
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full border shrink-0 ${isLightCanvas ? 'border-black/25' : 'border-white/30'}`}
                    style={{ backgroundColor: bgColor }}
                  />
                  <Palette className={`w-3.5 h-3.5 ${iconMutedClass}`} />
                  <span className="hidden sm:inline">Latar</span>
                </button>
                {showBgPicker && (
                  <div
                    className={`absolute right-0 top-11 z-30 w-52 p-2.5 rounded-xl border space-y-2.5 ${
                      isLightCanvas
                        ? 'bg-white border-black/10 text-[#1b1b1f] shadow-xl'
                        : 'bg-[#1c1c21] border-white/15 text-zinc-200 shadow-2xl'
                    }`}
                    onMouseLeave={() => setShowBgPicker(false)}
                  >
                    <div className={`text-[11px] font-semibold ${isLightCanvas ? 'text-[#1b1b1f]' : 'text-zinc-300'}`}>
                      Warna Latar Kanvas
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {BG_PRESETS.map((p) => (
                        <button
                          key={p.hex}
                          type="button"
                          onClick={() => {
                            handleChangeBgColor(p.hex);
                            setShowBgPicker(false);
                          }}
                          className={`h-7 rounded-lg border transition-transform hover:scale-105 cursor-pointer ${
                            bgColor.toLowerCase() === p.hex.toLowerCase()
                              ? 'border-blue-500 ring-2 ring-blue-500/50'
                              : isLightCanvas
                                ? 'border-black/15'
                                : 'border-white/20'
                          }`}
                          style={{ backgroundColor: p.hex }}
                          title={p.label}
                        />
                      ))}
                    </div>
                    <label
                      className={`flex items-center justify-between gap-2 pt-1.5 border-t text-[11px] cursor-pointer ${
                        isLightCanvas ? 'border-black/10 text-[#5b5b66]' : 'border-white/10 text-zinc-400'
                      }`}
                    >
                      <span>Warna Kustom</span>
                      <input
                        type="color"
                        value={bgColor}
                        onChange={(e) => handleChangeBgColor(e.target.value)}
                        className="w-7 h-6 rounded bg-transparent border-0 cursor-pointer"
                      />
                    </label>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={handleClearBoard}
                className={`h-9 px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                  isLightCanvas
                    ? 'bg-[#ececf4]/95 hover:bg-red-500/10 border border-black/10 hover:border-red-500/30 text-red-600 hover:text-red-700 shadow-xs'
                    : 'bg-[#232329] hover:bg-red-500/15 border border-white/10 hover:border-red-500/30 text-red-400 hover:text-red-300 shadow-sm'
                }`}
                title="Bersihkan Semua Gambar"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Bersihkan</span>
              </button>
            </div>
          )}
          UIOptions={{
            canvasActions: {
              loadScene: false,
              saveAsImage: true,
              export: { saveFileToDisk: true },
              changeViewBackgroundColor: true,
              clearCanvas: false,
            },
          }}
        />
      </div>
    </div>
  );
}
