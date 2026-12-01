import { Copy, ClipboardPaste, FileInput, Check, Settings } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useUIStore } from "../../store/useUIStore";
import { useLibraryStore } from "../../store/useLibraryStore";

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
  const { selectedPaths, imageList } = useLibraryStore();

  const numSelected = selectedPaths.size;
  const totalImages = imageList.length;
  const isNoneSelected = numSelected === 0;
  const isSingleSelected = numSelected === 1;

  return (
    <div className="shrink-0 bg-bg-secondary rounded-lg h-10 flex items-center justify-between px-3">
      {/* Left: copy/paste */}
      <div className="flex items-center gap-3">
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

      {/* Right: settings + export */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => useUIStore.getState().openCopyPasteSettings()}
          className="w-8 h-8 flex items-center justify-center rounded-md text-text-secondary hover:bg-surface hover:text-text-primary transition-colors"
          title="Copy & paste settings"
        >
          <Settings size={16} />
        </button>
        <button
          disabled={isNoneSelected}
          title={
            isNoneSelected
              ? "Select photos to export"
              : `Export ${numSelected} photo${numSelected > 1 ? "s" : ""}`
          }
          className="w-8 h-8 flex items-center justify-center rounded-md text-text-secondary hover:bg-surface hover:text-text-primary transition-colors disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed"
        >
          <FileInput size={18} />
        </button>
      </div>
    </div>
  );
}
