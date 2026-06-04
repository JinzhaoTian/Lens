import { useState, useCallback, useRef, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Settings,
  Cpu,
  SlidersHorizontal,
  Sun,
  Moon,
} from "lucide-react";
import { useUIStore } from "../../store/useUIStore";
import { useSettingsStore, type AppSettings } from "../../store/useSettingsStore";
import { Invokes } from "../../utils/invokes";
import { applyTheme, Theme } from "../../utils/themes";

/* ── Types ── */

type SettingsCategory = "general" | "processing";

interface CategoryDef {
  key: SettingsCategory;
  label: string;
  icon: React.ReactNode;
}

const CATEGORIES: CategoryDef[] = [
  { key: "general", label: "General", icon: <SlidersHorizontal size={16} /> },
  { key: "processing", label: "Processing", icon: <Cpu size={16} /> },
];

/* ── Persistence helper ── */

function persistSettings(settings: AppSettings) {
  invoke(Invokes.SaveSettings, { settings }).catch(console.error);
}

/* ── Sub-components ── */

/** Custom toggle switch */
function Switch({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-accent/50 ${
        checked ? "bg-accent" : "bg-surface border border-border-color"
      } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
        className={`inline-block h-4 w-4 rounded-full shadow-sm ${
          checked ? "bg-white" : "bg-text-secondary"
        }`}
        style={{ marginLeft: checked ? 22 : 6 }}
      />
    </button>
  );
}

/** Styled select dropdown */
function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | number;
  options: { value: string | number; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <label className="text-sm text-text-secondary shrink-0">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 rounded-md bg-surface border border-border-color px-3 text-sm text-text-primary focus-visible:ring-2 focus-visible:ring-accent/50 appearance-none cursor-pointer min-w-[140px]"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Styled range slider with value display */
function SliderField({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-sm text-text-secondary">{label}</label>
        <span className="text-sm font-medium text-text-primary tabular-nums min-w-[4rem] text-right">
          {value}
          {unit ? ` ${unit}` : ""}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-surface border border-border-color
          [&::-webkit-slider-thumb]:appearance-none
          [&::-webkit-slider-thumb]:h-5
          [&::-webkit-slider-thumb]:w-5
          [&::-webkit-slider-thumb]:rounded-full
          [&::-webkit-slider-thumb]:bg-accent
          [&::-webkit-slider-thumb]:shadow-md
          [&::-webkit-slider-thumb]:cursor-pointer
          [&::-webkit-slider-thumb]:border-2
          [&::-webkit-slider-thumb]:border-white/20"
      />
    </div>
  );
}

/* ── Section wrapper ── */

function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="p-5 bg-surface rounded-xl shadow-sm space-y-5 border border-border-color/30">
      <h3 className="text-sm font-semibold text-text-primary uppercase tracking-wider">
        {title}
      </h3>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

/* ── Main component ── */

export default function SettingsPanel() {
  const isOpen = useUIStore((s) => s.isSettingsOpen);
  const closeSettings = useUIStore((s) => s.closeSettings);
  const appSettings = useSettingsStore((s) => s.appSettings);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const [activeCategory, setActiveCategory] =
    useState<SettingsCategory>("general");
  const panelRef = useRef<HTMLDivElement>(null);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeSettings();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closeSettings]);

  // Generic update + persist
  const update = useCallback(
    <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
      const next = { ...useSettingsStore.getState().appSettings, [key]: value };
      updateSettings({ [key]: value } as Partial<AppSettings>);
      persistSettings(next);

      // Side effects
      if (key === "theme") {
        applyTheme(
          value === "light" ? Theme.Light : Theme.Dark
        );
      }
    },
    [updateSettings]
  );

  // Click-outside handler (backdrop click)
  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) {
        closeSettings();
      }
    },
    [closeSettings]
  );

  /* ── Tab content renderers ── */

  const renderGeneralTab = () => (
    <div className="space-y-6">
      {/* Appearance */}
      <SettingsSection title="Appearance">
        <div className="flex items-center justify-between gap-4">
          <label className="text-sm text-text-secondary">Theme</label>
          <div className="flex gap-1 bg-bg-primary rounded-lg p-1 border border-border-color/40">
            <button
              onClick={() => update("theme", "dark")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                appSettings.theme === "dark" || !appSettings.theme
                  ? "bg-accent text-white shadow-sm"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              <Moon size={14} />
              Dark
            </button>
            <button
              onClick={() => update("theme", "light")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                appSettings.theme === "light"
                  ? "bg-accent text-white shadow-sm"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              <Sun size={14} />
              Light
            </button>
          </div>
        </div>
      </SettingsSection>

      {/* File Display */}
      <SettingsSection title="File Display">
        <div className="flex items-center justify-between gap-4">
          <div>
            <label className="text-sm text-text-primary">Show file extensions</label>
            <p className="text-xs text-text-secondary mt-0.5">
              Display .jpg, .cr3, .nef suffixes in the grid
            </p>
          </div>
          <Switch
            checked={appSettings.showFileExtensions}
            onChange={(v) => update("showFileExtensions", v)}
          />
        </div>
      </SettingsSection>

      {/* Default Sort */}
      <SettingsSection title="Default Sort">
        <SelectField
          label="Sort by"
          value={appSettings.defaultSortBy || "capture_time"}
          options={[
            { value: "capture_time", label: "Capture Time" },
            { value: "file_name", label: "File Name" },
            { value: "file_size", label: "File Size" },
          ]}
          onChange={(v) => update("defaultSortBy", v)}
        />
        <SelectField
          label="Order"
          value={appSettings.defaultSortOrder || "desc"}
          options={[
            { value: "desc", label: "Newest first" },
            { value: "asc", label: "Oldest first" },
          ]}
          onChange={(v) => update("defaultSortOrder", v)}
        />
      </SettingsSection>
    </div>
  );

  const renderProcessingTab = () => (
    <div className="space-y-6">
      {/* Thumbnails */}
      <SettingsSection title="Thumbnails">
        <SliderField
          label="Thumbnail resolution"
          value={appSettings.thumbnailResolution || 512}
          min={128}
          max={1024}
          step={64}
          unit="px"
          onChange={(v) => update("thumbnailResolution", v)}
        />
        <SliderField
          label="Worker threads"
          value={appSettings.thumbnailWorkerThreads || 4}
          min={1}
          max={16}
          step={1}
          onChange={(v) => update("thumbnailWorkerThreads", v)}
        />
      </SettingsSection>

      {/* Cache */}
      <SettingsSection title="Cache">
        <SliderField
          label="Image cache size"
          value={appSettings.imageCacheSize || 200}
          min={50}
          max={500}
          step={10}
          unit="images"
          onChange={(v) => update("imageCacheSize", v)}
        />
      </SettingsSection>
    </div>
  );

  /* ── Render ── */

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex justify-end"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={handleBackdropClick}
        >
          {/* Backdrop */}
          <motion.div
            className="absolute inset-0 bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />

          {/* Panel */}
          <motion.div
            ref={panelRef}
            className="relative w-[420px] max-w-[90vw] h-full bg-bg-secondary border-l border-border-color/40 shadow-2xl flex flex-col"
            initial={{ x: 60, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 60, opacity: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 35 }}
          >
            {/* Header */}
            <header className="shrink-0 px-5 py-4 border-b border-border-color/30 flex items-center gap-3">
              <button
                onClick={closeSettings}
                className="h-8 w-8 rounded-md flex items-center justify-center hover:bg-surface transition-colors"
                title="Close settings"
              >
                <ArrowLeft size={16} className="text-text-secondary" />
              </button>
              <Settings size={18} className="text-text-secondary" />
              <h2 className="text-base font-semibold text-text-primary">
                Settings
              </h2>
            </header>

            {/* Category tabs */}
            <nav className="shrink-0 flex gap-1 px-5 pt-4 pb-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  onClick={() => setActiveCategory(cat.key)}
                  className={`relative flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    activeCategory === cat.key
                      ? "text-white"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  {activeCategory === cat.key && (
                    <motion.span
                      layoutId="settings-tab-bubble"
                      className="absolute inset-0 bg-accent rounded-md"
                      transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    {cat.icon}
                    {cat.label}
                  </span>
                </button>
              ))}
            </nav>

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeCategory}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.12 }}
                >
                  {activeCategory === "general"
                    ? renderGeneralTab()
                    : renderProcessingTab()}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Footer */}
            <footer className="shrink-0 px-5 py-3 border-t border-border-color/30">
              <p className="text-xs text-text-secondary">
                Changes are saved automatically
              </p>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
