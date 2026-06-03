import { Star, Copy, ClipboardPaste, FileInput, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import clsx from "clsx";
import { invoke } from "@tauri-apps/api/core";
import { useLibraryStore } from "../../store/useLibraryStore";
import { useSettingsStore } from "../../store/useSettingsStore";
import { Invokes } from "../../utils/invokes";

// ── Star rating ────────────────────────────────────────────────────────────

function StarRating({
  rating,
  onRate,
  disabled,
}: {
  rating: number;
  onRate: (r: number) => void;
  disabled: boolean;
}) {
  return (
    <div className={clsx("flex items-center gap-1", disabled && "cursor-not-allowed")}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          disabled={disabled}
          className="disabled:cursor-not-allowed"
          onClick={() => !disabled && onRate(star === rating ? 0 : star)}
          title={disabled ? "Select a photo to rate" : `Rate ${star} star${star > 1 ? "s" : ""}`}
        >
          <Star
            size={18}
            className={clsx(
              "transition-colors duration-150",
              disabled
                ? "text-text-secondary opacity-40"
                : star <= rating
                  ? "fill-accent text-accent"
                  : "text-text-secondary hover:text-accent",
            )}
          />
        </button>
      ))}
    </div>
  );
}

// ── Icon button with animated check state ─────────────────────────────────

function AnimatedIconButton({
  icon,
  checkedIcon = <Check size={18} className="text-green-500" />,
  isChecked,
  disabled,
  onClick,
  title,
}: {
  icon: React.ReactNode;
  checkedIcon?: React.ReactNode;
  isChecked: boolean;
  disabled: boolean;
  onClick: () => void;
  title: string;
}) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      title={title}
      className="relative w-8 h-8 flex items-center justify-center rounded-md text-text-secondary hover:bg-surface hover:text-text-primary transition-colors disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed"
    >
      <AnimatePresence mode="wait" initial={false}>
        {isChecked ? (
          <motion.div
            key="checked"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            transition={{ duration: 0.15 }}
            className="absolute"
          >
            {checkedIcon}
          </motion.div>
        ) : (
          <motion.div
            key="default"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            transition={{ duration: 0.15 }}
            className="absolute"
          >
            {icon}
          </motion.div>
        )}
      </AnimatePresence>
    </button>
  );
}

// ── BottomBar ──────────────────────────────────────────────────────────────

export default function BottomBar() {
  const { selectedPaths, activePath, imageList } = useLibraryStore();
  const appSettings = useSettingsStore((s) => s.appSettings);

  const numSelected = selectedPaths.size;
  const totalImages = imageList.length;
  const isNoneSelected = numSelected === 0;
  const isSingleSelected = numSelected === 1;

  // Rating from the active image
  const activeEntry = imageList.find((f) => f.path === activePath);
  const rating = activeEntry?.rating ?? 0;

  const handleRate = async (r: number) => {
    if (isNoneSelected || !activePath) return;
    await invoke(Invokes.SetRating, {
      paths: [activePath],
      rating: r,
    }).catch(console.error);
    // Optimistic update via re-fetching current folder
    const currentFolder = useLibraryStore.getState().currentFolderPath;
    if (currentFolder) {
      const images = await invoke(Invokes.OpenFolder, {
        path: currentFolder,
        sortBy: appSettings.defaultSortBy || "capture_time",
        sortOrder: appSettings.defaultSortOrder || "desc",
      }).catch(() => null);
      if (images && Array.isArray(images)) {
        useLibraryStore.getState().setImageList(images as never);
      }
    }
  };

  return (
    <div className="shrink-0 bg-bg-secondary rounded-lg h-10 flex items-center justify-between px-3">
      {/* Left: rating + copy/paste */}
      <div className="flex items-center gap-3">
        <StarRating rating={rating} onRate={handleRate} disabled={isNoneSelected} />

        <div className="h-5 w-px bg-surface" />

        <div className="flex items-center gap-1">
          <AnimatedIconButton
            icon={<Copy size={18} />}
            isChecked={false}
            disabled={!isSingleSelected}
            onClick={() => {}}
            title={isSingleSelected ? "Copy settings" : "Select one photo to copy settings"}
          />
          <AnimatedIconButton
            icon={<ClipboardPaste size={18} />}
            isChecked={false}
            disabled={isNoneSelected}
            onClick={() => {}}
            title={isNoneSelected ? "Select a photo to paste settings" : "Paste settings"}
          />
        </div>

        {/* Selection count */}
        <AnimatePresence initial={false}>
          {numSelected > 1 && (
            <motion.div
              initial={{ opacity: 0, width: 0, overflow: "hidden" }}
              animate={{ opacity: 1, width: "auto", overflow: "hidden" }}
              exit={{ opacity: 0, width: 0, overflow: "hidden" }}
              transition={{ duration: 0.2 }}
              className="flex items-center gap-3"
            >
              <div className="h-5 w-px bg-surface" />
              <span className="text-sm text-text-secondary whitespace-nowrap">
                {numSelected} / {totalImages} selected
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="grow" />

      {/* Right: export */}
      <div className="flex items-center gap-2">
        <button
          disabled={isNoneSelected}
          title={isNoneSelected ? "Select photos to export" : `Export ${numSelected} photo${numSelected > 1 ? "s" : ""}`}
          className="w-8 h-8 flex items-center justify-center rounded-md text-text-secondary hover:bg-surface hover:text-text-primary transition-colors disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed"
        >
          <FileInput size={18} />
        </button>
      </div>
    </div>
  );
}
