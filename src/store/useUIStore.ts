import { create } from "zustand";

export type ViewMode = "library" | "loupe";

interface DeleteConfirmState {
  isOpen: boolean;
  paths: string[];
  onConfirm?: () => void;
}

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
