import { create } from "zustand";

export interface ScanProgress {
  current: number;
  total: number;
  stage: string;
}

export interface ThumbnailProgress {
  current: number;
  total: number;
}

interface ProcessState {
  scanProgress: ScanProgress | null;
  thumbnailProgress: ThumbnailProgress | null;

  setScanProgress: (progress: ScanProgress | null) => void;
  setThumbnailProgress: (progress: ThumbnailProgress | null) => void;
  clearAllProgress: () => void;
}

export const useProcessStore = create<ProcessState>((set) => ({
  scanProgress: null,
  thumbnailProgress: null,

  setScanProgress: (progress) => set({ scanProgress: progress }),
  setThumbnailProgress: (progress) => set({ thumbnailProgress: progress }),
  clearAllProgress: () => set({ scanProgress: null, thumbnailProgress: null }),
}));
