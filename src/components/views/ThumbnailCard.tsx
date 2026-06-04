import { useLibraryStore } from "../../store/useLibraryStore";
import type { FileEntry } from "../../store/useLibraryStore";

interface ThumbnailCardProps {
  entry: FileEntry;
  isSelected: boolean;
  isActive: boolean;
  onClick: (e: React.MouseEvent) => void;
  onDoubleClick: () => void;
}

export default function ThumbnailCard({
  entry,
  isSelected,
  isActive,
  onClick,
  onDoubleClick,
}: ThumbnailCardProps) {
  const thumbnail = useLibraryStore((s) => s.thumbnailCache[entry.path]);

  return (
    <div
      className={`relative group cursor-pointer rounded-lg overflow-hidden transition-all duration-150 m-1 ${
        isSelected
          ? "ring-2 ring-blue-400 scale-[0.97]"
          : isActive
          ? "ring-1 ring-blue-400/50"
          : "ring-1 ring-transparent hover:ring-white/20"
      }`}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
    >
      {/* Thumbnail image */}
      <div className="w-full aspect-square bg-surface flex items-center justify-center overflow-hidden">
        {thumbnail ? (
          <img
            src={thumbnail}
            alt={entry.filename}
            className="w-full h-full object-cover"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-text-secondary">
            <span className="text-3xl mb-1">🖼️</span>
            <span className="text-[10px]">Loading...</span>
          </div>
        )}
      </div>

      {/* File info overlay */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-2">
        <p className="text-xs text-white truncate font-medium">
          {entry.filename}
        </p>
      </div>

      {/* Pair indicator */}
      {entry.pairType === "raw" && entry.rawPairPath && (
        <div className="absolute top-2 left-2 bg-yellow-500/80 text-[9px] text-white px-1 py-0.5 rounded">
          RAW+JPEG
        </div>
      )}
    </div>
  );
}
