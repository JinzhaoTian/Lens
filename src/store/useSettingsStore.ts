import { create } from "zustand";

export interface AppSettings {
  rootFolders: string[];
  pinnedFolders: string[];
  lastFolderPath: string | null;
  theme: string;
  thumbnailResolution: number;
  thumbnailWorkerThreads: number;
  imageCacheSize: number;
  showFileExtensions: boolean;
  defaultSortBy: string;
  defaultSortOrder: string;
}

interface SettingsState {
  appSettings: AppSettings;
  supportedFileTypes: string[];
  isSettingsLoaded: boolean;

  setAppSettings: (settings: AppSettings) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  setSupportedFileTypes: (types: string[]) => void;
  setSettingsLoaded: (loaded: boolean) => void;
}

const DEFAULT_SETTINGS: AppSettings = {
  rootFolders: [],
  pinnedFolders: [],
  lastFolderPath: null,
  theme: "dark",
  thumbnailResolution: 512,
  thumbnailWorkerThreads: 4,
  imageCacheSize: 200,
  showFileExtensions: true,
  defaultSortBy: "capture_time",
  defaultSortOrder: "desc",
};

export const useSettingsStore = create<SettingsState>((set) => ({
  appSettings: DEFAULT_SETTINGS,
  supportedFileTypes: [],
  isSettingsLoaded: false,

  setAppSettings: (settings) => set({ appSettings: settings, isSettingsLoaded: true }),
  updateSettings: (partial) =>
    set((state) => ({
      appSettings: { ...state.appSettings, ...partial },
    })),
  setSupportedFileTypes: (types) => set({ supportedFileTypes: types }),
  setSettingsLoaded: (loaded) => set({ isSettingsLoaded: loaded }),
}));
