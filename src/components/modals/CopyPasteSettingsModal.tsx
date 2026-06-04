import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { useUIStore, type CopyPasteSettings, type PasteMode, COPYABLE_PROPERTY_KEYS, PROPERTY_GROUPS } from "../../store/useUIStore";

/* ── Capitalize helper ── */

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ── PasteModeSwitch ── */

function PasteModeSwitch({
  mode,
  onChange,
}: {
  mode: PasteMode;
  onChange: (m: PasteMode) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mergeRef = useRef<HTMLButtonElement>(null);
  const replaceRef = useRef<HTMLButtonElement>(null);
  const [bubbleStyle, setBubbleStyle] = useState<{ x: number; width: number }>({ x: 0, width: 0 });
  const isInitial = useRef(true);

  const measure = useCallback(() => {
    const el = mode === "merge" ? mergeRef.current : replaceRef.current;
    if (el && containerRef.current) {
      const rect = { x: el.offsetLeft, width: el.offsetWidth };
      if (isInitial.current) {
        const fromX = mode === "replace" ? containerRef.current.offsetWidth : -rect.width;
        setBubbleStyle({ x: fromX, width: rect.width });
        // Force reflow for initial animation
        requestAnimationFrame(() => {
          setBubbleStyle({ x: rect.x, width: rect.width });
          isInitial.current = false;
        });
      } else {
        setBubbleStyle({ x: rect.x, width: rect.width });
      }
    }
  }, [mode]);

  useEffect(() => { measure(); }, [measure]);

  return (
    <div
      ref={containerRef}
      className="relative flex w-full gap-1 bg-bg-primary p-1 rounded-md"
    >
      <motion.div
        className="absolute top-1 bottom-1 z-0 bg-accent shadow-sm"
        style={{ borderRadius: 6 }}
        animate={{ x: bubbleStyle.x, width: bubbleStyle.width }}
        transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
      />
      <button
        ref={mergeRef}
        onClick={() => onChange("merge")}
        className={`relative flex-1 flex items-center justify-center gap-2 py-1.5 text-sm rounded-md transition-colors ${
          mode === "merge" ? "text-white" : "text-text-secondary hover:text-text-primary"
        }`}
      >
        <span className="relative z-10 font-medium">Merge</span>
      </button>
      <button
        ref={replaceRef}
        onClick={() => onChange("replace")}
        className={`relative flex-1 flex items-center justify-center gap-2 py-1.5 text-sm rounded-md transition-colors ${
          mode === "replace" ? "text-white" : "text-text-secondary hover:text-text-primary"
        }`}
      >
        <span className="relative z-10 font-medium">Replace</span>
      </button>
    </div>
  );
}

/* ── Toggle switch ── */

function Switch({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
        checked ? "bg-accent" : "bg-bg-primary border border-border-color"
      }`}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
        className={`inline-block h-3.5 w-3.5 rounded-full shadow-sm ${
          checked ? "bg-white" : "bg-text-secondary"
        }`}
        style={{ marginLeft: checked ? 18 : 4 }}
      />
    </button>
  );
}

/* ── Main component ── */

export default function CopyPasteSettingsModal() {
  const isOpen = useUIStore((s) => s.isCopyPasteSettingsOpen);
  const closeModal = useUIStore((s) => s.closeCopyPasteSettings);
  const savedSettings = useUIStore((s) => s.copyPasteSettings);
  const saveSettings = useUIStore((s) => s.setCopyPasteSettings);

  const [local, setLocal] = useState<CopyPasteSettings>(savedSettings);

  // Reset local state when modal opens
  useEffect(() => {
    if (isOpen) {
      setLocal(savedSettings);
    }
  }, [isOpen, savedSettings]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closeModal]);

  const handleSave = useCallback(() => {
    saveSettings(local);
    closeModal();
  }, [local, saveSettings, closeModal]);

  const handleSelectAll = () => {
    setLocal((prev) => ({ ...prev, includedProperties: [...COPYABLE_PROPERTY_KEYS] }));
  };

  const handleSelectNone = () => {
    setLocal((prev) => ({ ...prev, includedProperties: [] }));
  };

  const handleGroupToggle = (keys: string[], checked: boolean) => {
    setLocal((prev) => {
      const set = new Set(prev.includedProperties);
      keys.forEach((k) => (checked ? set.add(k) : set.delete(k)));
      return { ...prev, includedProperties: Array.from(set) };
    });
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          {/* Backdrop */}
          <motion.div
            className="absolute inset-0 bg-black/40 backdrop-blur-xs"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />

          {/* Modal */}
          <motion.div
            className="relative w-[560px] max-w-[94vw] max-h-[85vh] bg-bg-secondary border border-border-color/40 rounded-xl shadow-2xl flex flex-col overflow-hidden"
            initial={{ scale: 0.93, opacity: 0, y: 18 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.93, opacity: 0, y: 18 }}
            transition={{ type: "spring", stiffness: 400, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <header className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-border-color/30">
              <h2 className="text-sm font-semibold text-text-primary">
                Copy &amp; Paste Settings
              </h2>
              <button
                onClick={closeModal}
                className="h-7 w-7 rounded-md flex items-center justify-center hover:bg-surface transition-colors"
                title="Close"
              >
                <X size={15} className="text-text-secondary" />
              </button>
            </header>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
              {/* Paste Mode */}
              <div className="space-y-2">
                <h3 className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                  Paste Mode
                </h3>
                <PasteModeSwitch
                  mode={local.mode}
                  onChange={(mode) => setLocal((p) => ({ ...p, mode }))}
                />
                <p className="text-xs text-text-secondary leading-relaxed">
                  <span className="font-semibold text-text-primary">Merge:</span>{" "}
                  Only overwrite properties that are checked below, keeping other destination values intact.
                  <br />
                  <span className="font-semibold text-text-primary">Replace:</span>{" "}
                  Clear all destination properties and apply only the copied set.
                </p>
              </div>

              {/* Included Properties */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                    Included Properties
                  </h3>
                  <div className="flex gap-2">
                    <button
                      onClick={handleSelectAll}
                      className="text-xs font-medium text-accent hover:text-hover-color transition-colors px-2 py-1 rounded hover:bg-surface"
                    >
                      Select All
                    </button>
                    <button
                      onClick={handleSelectNone}
                      className="text-xs font-medium text-text-secondary hover:text-text-primary transition-colors px-2 py-1 rounded hover:bg-surface"
                    >
                      Select None
                    </button>
                  </div>
                </div>
                <div className="bg-bg-primary rounded-lg border border-border-color/40 p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
                    {Object.entries(PROPERTY_GROUPS).map(([section, groups]) => (
                      <div key={section}>
                        <h4 className="text-xs font-semibold text-text-primary uppercase tracking-wider mb-2.5">
                          {capitalize(section)}
                        </h4>
                        {groups.map((group) => {
                          const isFullyChecked = group.keys.every((k) =>
                            local.includedProperties.includes(k)
                          );
                          return (
                            <div
                              key={group.label}
                              className="flex items-center justify-between mb-1.5 last:mb-0"
                            >
                              <span className="text-sm text-text-secondary">
                                {group.label}
                              </span>
                              <Switch
                                checked={isFullyChecked}
                                onChange={(v) => handleGroupToggle(group.keys, v)}
                              />
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <footer className="shrink-0 flex justify-end gap-3 px-5 py-3 border-t border-border-color/30">
              <button
                onClick={closeModal}
                className="px-4 py-1.5 rounded-md text-sm font-medium text-text-secondary bg-surface hover:text-text-primary transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                className="px-4 py-1.5 rounded-md text-sm font-medium bg-accent text-white hover:bg-hover-color transition-colors shadow-sm"
              >
                Save
              </button>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
