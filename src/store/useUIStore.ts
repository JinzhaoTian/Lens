import { create } from "zustand";

export type ViewMode = "library" | "loupe";

interface DeleteConfirmState {
  isOpen: boolean;
  paths: string[];
  onConfirm?: () => void;
}

export type PasteMode = "merge" | "replace";

export interface CopyPasteSettings {
  mode: PasteMode;
  includedProperties: string[];
}

export const COPYABLE_PROPERTY_KEYS: string[] = [
  "rating",
  "labels",
  "colorLabel",
  "gps_lat",
  "gps_lng",
  "gps_alt",
  "copyright",
  "camera_model",
  "lens_model",
];

export const PROPERTY_GROUPS: Record<string, { label: string; keys: string[] }[]> = {
  organization: [
    { label: "Rating", keys: ["rating"] },
    { label: "Labels", keys: ["labels"] },
    { label: "Color Label", keys: ["colorLabel"] },
  ],
  metadata: [
    { label: "Camera Model", keys: ["camera_model"] },
    { label: "Lens Model", keys: ["lens_model"] },
    { label: "Copyright", keys: ["copyright"] },
  ],
  gps: [
    { label: "GPS Coordinates", keys: ["gps_lat", "gps_lng", "gps_alt"] },
  ],
};

export const DEFAULT_COPY_PASTE_SETTINGS: CopyPasteSettings = {
  mode: "merge",
  includedProperties: [...COPYABLE_PROPERTY_KEYS],
};

interface UIState {
  // View mode
  activeView: ViewMode;

  // Panel visibility
  isLeftPanelVisible: boolean;
  isRightPanelVisible: boolean;

  // Panel sizes
  leftPanelWidth: number;
  rightPanelWidth: number;

  // Fullscreen mode
  isFullScreen: boolean;

  // Layout ready flag
  isLayoutReady: boolean;

  // Settings panel
  isSettingsOpen: boolean;

  // Copy & paste settings modal
  isCopyPasteSettingsOpen: boolean;
  copyPasteSettings: CopyPasteSettings;

  // Modal states
  deleteConfirmModal: DeleteConfirmState;

  // Actions
  setActiveView: (view: ViewMode) => void;
  toggleLeftPanel: () => void;
  toggleRightPanel: () => void;
  setLeftPanelWidth: (width: number) => void;
  setRightPanelWidth: (width: number) => void;
  toggleFullScreen: () => void;
  setLayoutReady: (ready: boolean) => void;
  openSettings: () => void;
  closeSettings: () => void;
  openCopyPasteSettings: () => void;
  closeCopyPasteSettings: () => void;
  setCopyPasteSettings: (settings: CopyPasteSettings) => void;

  // Modal actions
  openDeleteConfirm: (paths: string[], onConfirm?: () => void) => void;
  closeDeleteConfirm: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  activeView: "library",
  isLeftPanelVisible: true,
  isRightPanelVisible: false,
  leftPanelWidth: 260,
  rightPanelWidth: 280,
  isFullScreen: false,
  isLayoutReady: false,
  isSettingsOpen: false,
  isCopyPasteSettingsOpen: false,
  copyPasteSettings: DEFAULT_COPY_PASTE_SETTINGS,

  deleteConfirmModal: {
    isOpen: false,
    paths: [],
  },

  setActiveView: (view) => set({ activeView: view }),
  toggleLeftPanel: () => set((s) => ({ isLeftPanelVisible: !s.isLeftPanelVisible })),
  toggleRightPanel: () => set((s) => ({ isRightPanelVisible: !s.isRightPanelVisible })),
  setLeftPanelWidth: (width) => set({ leftPanelWidth: width }),
  setRightPanelWidth: (width) => set({ rightPanelWidth: width }),
  toggleFullScreen: () => set((s) => ({ isFullScreen: !s.isFullScreen })),
  setLayoutReady: (ready) => set({ isLayoutReady: ready }),

  openSettings: () => set({ isSettingsOpen: true }),
  closeSettings: () => set({ isSettingsOpen: false }),
  openCopyPasteSettings: () => set({ isCopyPasteSettingsOpen: true }),
  closeCopyPasteSettings: () => set({ isCopyPasteSettingsOpen: false }),
  setCopyPasteSettings: (settings) => set({ copyPasteSettings: settings }),

  openDeleteConfirm: (paths, onConfirm) =>
    set({
      deleteConfirmModal: {
        isOpen: true,
        paths,
        onConfirm,
      },
    }),
  closeDeleteConfirm: () =>
    set({
      deleteConfirmModal: { isOpen: false, paths: [] },
    }),
}));
