import { useEffect, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useLoupeStore } from "../../store/useLoupeStore";
import { useUIStore } from "../../store/useUIStore";
import { Invokes } from "../../utils/invokes";

/// Full-screen loupe view for viewing a single photo.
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

  // Keyboard shortcuts: arrow navigation, Escape to close
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveView("library");
        closeLoupe();
        return;
      }

      if (!currentEntry) return;

      switch (e.key) {
        case "ArrowLeft":
          navigatePrev();
          break;
        case "ArrowRight":
          navigateNext();
          break;
      }
    },
    [currentEntry, setActiveView, closeLoupe, navigateNext, navigatePrev]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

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
