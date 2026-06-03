import { create } from "zustand";
import type { FileEntry } from "./useLibraryStore";

interface LoupeState {
  // Current image
  currentIndex: number;
  currentEntry: FileEntry | null;
  previewUrl: string | null;
  isPreloading: boolean;

  // Image list for navigation
  navigationList: FileEntry[];

  // Actions
  openImage: (index: number, list: FileEntry[]) => void;
  closeLoupe: () => void;
  navigateNext: () => void;
  navigatePrev: () => void;
  setPreviewUrl: (url: string | null) => void;
  setPreloading: (loading: boolean) => void;
}

export const useLoupeStore = create<LoupeState>((set, get) => ({
  currentIndex: 0,
  currentEntry: null,
  previewUrl: null,
  isPreloading: false,
  navigationList: [],

  openImage: (index, list) => {
    const entry = list[index] ?? null;
    set({
      currentIndex: index,
      currentEntry: entry,
      navigationList: list,
      previewUrl: null,
      isPreloading: true,
    });
  },

  closeLoupe: () =>
    set({
      currentIndex: 0,
      currentEntry: null,
      previewUrl: null,
      navigationList: [],
    }),

  navigateNext: () => {
    const { currentIndex, navigationList } = get();
    if (currentIndex < navigationList.length - 1) {
      const next = currentIndex + 1;
      set({
        currentIndex: next,
        currentEntry: navigationList[next],
        previewUrl: null,
        isPreloading: true,
      });
    }
  },

  navigatePrev: () => {
    const { currentIndex, navigationList } = get();
    if (currentIndex > 0) {
      const prev = currentIndex - 1;
      set({
        currentIndex: prev,
        currentEntry: navigationList[prev],
        previewUrl: null,
        isPreloading: true,
      });
    }
  },

  setPreviewUrl: (url) => set({ previewUrl: url, isPreloading: false }),
  setPreloading: (loading) => set({ isPreloading: loading }),
}));
