import { useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useLibraryStore } from "../../store/useLibraryStore";
import { Invokes } from "../../utils/invokes";
import type { FileEntry } from "../../store/useLibraryStore";

interface ThumbnailCardProps {
  entry: FileEntry;
  isSelected: boolean;
  isActive: boolean;
  onClick: (e: React.MouseEvent) => void;
  onDoubleClick: () => void;
}

const PICK_COLORS: Record<number, string> = {
  0: "transparent",
  1: "#4caf50", // green - picked
  2: "#f44336", // red - rejected
};

const PICK_LABELS: Record<number, string> = {
  0: "",
  1: "✓",
  2: "✗",
};

export default function ThumbnailCard({
  entry,
  isSelected,
  isActive,
  onClick,
  onDoubleClick,
}: ThumbnailCardProps) {
  const thumbnail = useLibraryStore((s) => s.thumbnailCache[entry.path]);
  const setImageList = useLibraryStore((s) => s.setImageList);
  const imageList = useLibraryStore((s) => s.imageList);
  const pickStatus = entry.pickStatus ?? 0;

  /// Handle star rating click — set rating and update local state
  const handleRatingClick = useCallback(
    async (e: React.MouseEvent, starValue: number) => {
      e.stopPropagation();
      const rating = starValue * 2; // 1-5 stars → 2,4,6,8,10 on 0-10 scale
      await invoke(Invokes.SetRating, { paths: [entry.path], rating });
      // Update local state optimistically
      const updated = imageList.map((f) =>
        f.path === entry.path ? { ...f, rating } : f
      );
      setImageList(updated);
    },
    [entry.path, imageList, setImageList]
  );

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

      {/* Pick status badge */}
      {pickStatus > 0 && (
        <div
          className="absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white shadow-md"
          style={{ backgroundColor: PICK_COLORS[pickStatus] }}
        >
          {PICK_LABELS[pickStatus]}
        </div>
      )}

      {/* Pair indicator */}
      {entry.pairType === "raw" && entry.rawPairPath && (
        <div className="absolute top-2 left-2 bg-yellow-500/80 text-[9px] text-white px-1 py-0.5 rounded">
          RAW+JPEG
        </div>
      )}

      {/* Interactive rating stars (RapidRAW pattern) */}
      <div className="absolute bottom-8 left-2 flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            className={`text-xs drop-shadow-sm transition-colors ${
              (entry.rating ?? 0) >= star * 2
                ? "text-yellow-400"
                : "text-white/30 hover:text-yellow-300"
            }`}
            onClick={(e) => handleRatingClick(e, star)}
            title={`Rate ${star} star${star > 1 ? "s" : ""}`}
          >
            ★
          </button>
        ))}
      </div>
    </div>
  );
}
