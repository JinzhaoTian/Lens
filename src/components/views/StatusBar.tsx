import { useLibraryStore } from "../../store/useLibraryStore";
import { useProcessStore } from "../../store/useProcessStore";

/// Bottom status bar showing folder info, file counts, and progress.
export default function StatusBar() {
  const currentFolderPath = useLibraryStore((s) => s.currentFolderPath);
  const imageList = useLibraryStore((s) => s.imageList);
  const selectedPaths = useLibraryStore((s) => s.selectedPaths);
  const scanProgress = useProcessStore((s) => s.scanProgress);
  const thumbnailProgress = useProcessStore((s) => s.thumbnailProgress);

  const selectedCount = selectedPaths.size;
  const totalCount = imageList.length;

  // Format folder path for display
  const displayPath = currentFolderPath
    ? currentFolderPath.length > 60
      ? "..." + currentFolderPath.slice(-57)
      : currentFolderPath
    : "No folder selected";

  return (
    <div className="h-6 flex items-center px-4 bg-bg-secondary border-t border-border-color text-[11px] text-text-secondary gap-4">
      {/* Folder path */}
      <span className="flex-shrink max-w-md truncate">📁 {displayPath}</span>

      {/* File counts */}
      <span className="shrink-0">
        📷 {totalCount} photo{totalCount !== 1 ? "s" : ""}
      </span>

      {/* Selection count */}
      {selectedCount > 0 && (
        <span className="shrink-0 text-blue-300">
          ✨ {selectedCount} selected
        </span>
      )}

      {/* Spacer */}
      <div className="flex-1" />

      {/* Scan progress */}
      {scanProgress && scanProgress.total > 0 && (
        <span className="shrink-0">
          🔍 Scanning: {scanProgress.current}/{scanProgress.total} ({scanProgress.stage})
        </span>
      )}

      {/* Thumbnail progress */}
      {thumbnailProgress && thumbnailProgress.total > 0 && (
        <span className="shrink-0">
          🖼️ Thumbnails: {thumbnailProgress.current}/{thumbnailProgress.total}
        </span>
      )}
    </div>
  );
}
