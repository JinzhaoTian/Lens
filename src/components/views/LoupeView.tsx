import { useEffect, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useLoupeStore } from "../../store/useLoupeStore";
import { useUIStore } from "../../store/useUIStore";
import { Invokes } from "../../utils/invokes";

/// Full-screen loupe view for viewing a single photo.
/// Supports P/X/U keyboard shortcuts with auto-advance.
export default function LoupeView() {
  const {
    currentIndex,
    currentEntry,
    previewUrl,
    isPreloading,
    navigationList,
    closeLoupe,
    navigateNext,
    navigatePrev,
    setPreviewUrl,
  } = useLoupeStore();

  const setActiveView = useUIStore((s) => s.setActiveView);

  // Load high-res preview
  useEffect(() => {
    if (!currentEntry) return;

    (async () => {
      const data = await invoke<string | null>(Invokes.GetThumbnail, {
        path: currentEntry.path,
      });
      setPreviewUrl(data);
    })();
  }, [currentEntry, setPreviewUrl]);

  // Keyboard shortcuts
  const handleKeyDown = useCallback(
    async (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveView("library");
        closeLoupe();
        return;
      }

      if (!currentEntry) return;

      const path = currentEntry.path;

      switch (e.key.toUpperCase()) {
        case "P":
          // Pick
          await invoke(Invokes.SetPickStatus, { paths: [path], status: 1 });
          advanceToNext();
          break;
        case "X":
          // Reject
          await invoke(Invokes.SetPickStatus, { paths: [path], status: 2 });
          advanceToNext();
          break;
        case "U":
          // Unflag
          await invoke(Invokes.SetPickStatus, { paths: [path], status: 0 });
          break;
        case "ArrowLeft":
          navigatePrev();
          break;
        case "ArrowRight":
          navigateNext();
          break;
        case "1":
        case "2":
        case "3":
        case "4":
        case "5":
          // Set rating (1-5 stars → 2-10 on 0-10 scale)
          await invoke(Invokes.SetRating, {
            paths: [path],
            rating: parseInt(e.key) * 2,
          });
          break;
      }
    },
    [currentEntry, setActiveView, closeLoupe, navigateNext, navigatePrev]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  // Auto-advance to next unflagged image after P/X
  const advanceToNext = useCallback(() => {
    // Find next unflagged image in navigation list
    // For now, simply advance to next
    if (currentIndex < navigationList.length - 1) {
      navigateNext();
    }
  }, [currentIndex, navigationList.length, navigateNext]);

  if (!currentEntry) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p className="text-text-secondary">No image selected</p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-bg-primary">
      {/* Toolbar */}
      <div className="h-10 flex items-center px-4 border-b border-border-color bg-bg-secondary gap-3">
        <button
          className="text-xs px-2 py-1 rounded hover:bg-white/10 transition-colors"
          onClick={() => {
            setActiveView("library");
            closeLoupe();
          }}
        >
          ← Back to Grid
        </button>

        <div className="w-px h-4 bg-border-color" />

        <span className="text-xs text-text-secondary truncate flex-1">
          {currentEntry.filename} ({currentIndex + 1} / {navigationList.length})
        </span>

        {/* Flag buttons */}
        <button
          className="text-xs px-2 py-1 rounded bg-green-500/20 text-green-400 hover:bg-green-500/30 transition-colors"
          onClick={async () => {
            await invoke(Invokes.SetPickStatus, {
              paths: [currentEntry.path],
              status: 1,
            });
            advanceToNext();
          }}
        >
          ✓ Pick (P)
        </button>
        <button
          className="text-xs px-2 py-1 rounded bg-red-500/20 text-red-400 hover:bg-red-500/30 transition-colors"
          onClick={async () => {
            await invoke(Invokes.SetPickStatus, {
              paths: [currentEntry.path],
              status: 2,
            });
            advanceToNext();
          }}
        >
          ✗ Reject (X)
        </button>
        <button
          className="text-xs px-2 py-1 rounded hover:bg-white/10 text-text-secondary transition-colors"
          onClick={async () => {
            await invoke(Invokes.SetPickStatus, {
              paths: [currentEntry.path],
              status: 0,
            });
          }}
        >
          Unflag (U)
        </button>
      </div>

      {/* Image area */}
      <div className="flex-1 flex items-center justify-center overflow-hidden relative">
        {isPreloading && (
          <div className="absolute inset-0 flex items-center justify-center bg-bg-primary z-10">
            <span className="text-sm text-text-secondary animate-pulse">
              Loading...
            </span>
          </div>
        )}

        {previewUrl ? (
          <img
            src={previewUrl}
            alt={currentEntry.filename}
            className="max-w-full max-h-full object-contain"
            style={{ imageRendering: "auto" }}
          />
        ) : (
          <div className="text-6xl">🖼️</div>
        )}
      </div>

      {/* Metadata bar */}
      <div className="h-8 flex items-center px-4 border-t border-border-color bg-bg-secondary text-[11px] text-text-secondary gap-4">
        {currentEntry.cameraModel && <span>📷 {currentEntry.cameraModel}</span>}
        {currentEntry.lensModel && <span>🔍 {currentEntry.lensModel}</span>}
        {currentEntry.iso && <span>ISO {currentEntry.iso}</span>}
        {currentEntry.aperture && <span>{currentEntry.aperture}</span>}
        {currentEntry.shutterSpeed && <span>{currentEntry.shutterSpeed}</span>}
        {currentEntry.captureTime && <span>📅 {currentEntry.captureTime}</span>}
      </div>
    </div>
  );
}
