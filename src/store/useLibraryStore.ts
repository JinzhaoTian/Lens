import { create } from "zustand";

// ---- Types (mirrors Rust FileEntry and FileMetadata) ----

export interface FileEntry {
  id: number;
  path: string;
  filename: string;
  extension: string;
  fileSize: number;
  width: number | null;
  height: number | null;
  aspectRatio: number | null;
  orientation: number | null;
  fileType: string;
  modifiedTime: number;
  captureTime: string | null;
  captureYear: number | null;
  captureMonth: number | null;
  captureDay: number | null;
  cameraModel: string | null;
  lensModel: string | null;
  focalLength: string | null;
  aperture: string | null;
  shutterSpeed: string | null;
  iso: number | null;
  exposureBias: string | null;
  whiteBalance: string | null;
  flashFired: boolean | null;
  gpsLat: number | null;
  gpsLng: number | null;
  gpsAlt: number | null;
  copyright: string | null;
  software: string | null;
  rawPairPath: string | null;
  pairType: string | null;
  thumbnailHash: string | null;
  indexedAt: number;
  pickStatus: number | null;
  rating: number | null;
  colorLabel: number | null;
}

export interface FolderNode {
  name: string;
  path: string;
  children: FolderNode[];
  imageCount: number | null;
  isExpanded: boolean;
  isPinned: boolean;
  isScanned: boolean;
}

export interface SortCriteria {
  key: "capture_time" | "filename" | "file_size" | "modified_time" | "rating" | "pick_status";
  order: "asc" | "desc";
}

export interface FilterCriteria {
  pickStatus: "all" | "picked" | "rejected" | "unflagged";
  ratingMin: number;
  fileType: "all" | "raw" | "jpeg";
  searchQuery: string;
}

// ---- Store State ----

interface LibraryState {
  // Folder browsing
  rootFolders: string[];
  currentFolderPath: string | null;
  folderTrees: FolderNode[];
  pinnedFolders: string[];

  // Image data
  imageList: FileEntry[];
  totalImageCount: number;

  // Selection
  selectedPaths: Set<string>;
  activePath: string | null;

  // Sorting & Filtering
  sortCriteria: SortCriteria;
  filterCriteria: FilterCriteria;

  // Thumbnail cache (path -> base64 data URL)
  thumbnailCache: Record<string, string>;

  // Expanded folders in tree
  expandedFolders: Set<string>;

  // Loading states
  isFolderLoading: boolean;
  isViewLoading: boolean;

  // ---- Actions ----
  setRootFolders: (folders: string[]) => void;
  toggleExpandedFolder: (path: string) => void;
  setCurrentFolder: (path: string | null) => void;
  setFolderTrees: (trees: FolderNode[]) => void;
  setPinnedFolders: (folders: string[]) => void;

  setImageList: (images: FileEntry[]) => void;
  setTotalImageCount: (count: number) => void;

  selectPath: (path: string, multi?: boolean) => void;
  deselectPath: (path: string) => void;
  selectAll: () => void;
  clearSelection: () => void;
  setActivePath: (path: string | null) => void;

  setSortCriteria: (sort: SortCriteria) => void;
  setFilterCriteria: (filter: Partial<FilterCriteria>) => void;
  resetFilter: () => void;

  setThumbnailCache: (path: string, dataUrl: string) => void;
  clearThumbnailCache: () => void;

  setFolderLoading: (loading: boolean) => void;
  setViewLoading: (loading: boolean) => void;

  // Derived helpers
  getSelectedEntries: () => FileEntry[];
  getFilteredImageList: () => FileEntry[];
}

const DEFAULT_SORT: SortCriteria = { key: "capture_time", order: "desc" };
const DEFAULT_FILTER: FilterCriteria = {
  pickStatus: "all",
  ratingMin: 0,
  fileType: "all",
  searchQuery: "",
};

export const useLibraryStore = create<LibraryState>((set, get) => ({
  rootFolders: [],
  currentFolderPath: null,
  folderTrees: [],
  pinnedFolders: [],

  imageList: [],
  totalImageCount: 0,

  selectedPaths: new Set<string>(),
  activePath: null,

  sortCriteria: DEFAULT_SORT,
  filterCriteria: DEFAULT_FILTER,

  thumbnailCache: {},

  expandedFolders: new Set<string>(),

  isFolderLoading: false,
  isViewLoading: false,

  // Folder actions
  setRootFolders: (folders) => set({ rootFolders: folders }),
  toggleExpandedFolder: (path) =>
    set((state) => {
      const next = new Set(state.expandedFolders);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return { expandedFolders: next };
    }),
  setCurrentFolder: (path) => set({ currentFolderPath: path, imageList: [], totalImageCount: 0 }),
  setFolderTrees: (trees) => set({ folderTrees: trees }),
  setPinnedFolders: (folders) => set({ pinnedFolders: folders }),

  // Image actions
  setImageList: (images) => set({ imageList: images, totalImageCount: images.length }),
  setTotalImageCount: (count) => set({ totalImageCount: count }),

  // Selection actions
  selectPath: (path, multi = false) =>
    set((state) => {
      const newSelection = multi ? new Set(state.selectedPaths) : new Set<string>();
      newSelection.add(path);
      return { selectedPaths: newSelection, activePath: path };
    }),
  deselectPath: (path) =>
    set((state) => {
      const newSelection = new Set(state.selectedPaths);
      newSelection.delete(path);
      return { selectedPaths: newSelection };
    }),
  selectAll: () =>
    set((state) => {
      const all = new Set(state.imageList.map((f) => f.path));
      return { selectedPaths: all };
    }),
  clearSelection: () => set({ selectedPaths: new Set(), activePath: null }),
  setActivePath: (path) => set({ activePath: path }),

  // Sort & Filter
  setSortCriteria: (sort) => set({ sortCriteria: sort }),
  setFilterCriteria: (filter) =>
    set((state) => ({
      filterCriteria: { ...state.filterCriteria, ...filter },
    })),
  resetFilter: () => set({ filterCriteria: DEFAULT_FILTER }),

  // Thumbnail cache
  setThumbnailCache: (path, dataUrl) =>
    set((state) => ({
      thumbnailCache: { ...state.thumbnailCache, [path]: dataUrl },
    })),
  clearThumbnailCache: () => set({ thumbnailCache: {} }),

  setFolderLoading: (loading) => set({ isFolderLoading: loading }),
  setViewLoading: (loading) => set({ isViewLoading: loading }),

  // Derived getters
  getSelectedEntries: () => {
    const { imageList, selectedPaths } = get();
    return imageList.filter((f) => selectedPaths.has(f.path));
  },
  getFilteredImageList: () => {
    const { imageList, filterCriteria, sortCriteria } = get();
    let filtered = [...imageList];

    // Filter by pick status
    if (filterCriteria.pickStatus !== "all") {
      const pickMap: Record<string, number> = { picked: 1, rejected: 2, unflagged: 0 };
      const target = pickMap[filterCriteria.pickStatus];
      filtered = filtered.filter((f) => (f.pickStatus ?? 0) === target);
    }

    // Filter by rating
    if (filterCriteria.ratingMin > 0) {
      filtered = filtered.filter((f) => (f.rating ?? 0) >= filterCriteria.ratingMin);
    }

    // Filter by file type
    if (filterCriteria.fileType !== "all") {
      filtered = filtered.filter((f) => f.fileType === filterCriteria.fileType);
    }

    // Search query (client-side filter for already loaded results)
    if (filterCriteria.searchQuery) {
      const q = filterCriteria.searchQuery.toLowerCase();
      filtered = filtered.filter(
        (f) =>
          f.filename.toLowerCase().includes(q) ||
          (f.cameraModel ?? "").toLowerCase().includes(q) ||
          (f.lensModel ?? "").toLowerCase().includes(q)
      );
    }

    // Sort
    filtered.sort((a, b) => {
      let va: number | string, vb: number | string;
      switch (sortCriteria.key) {
        case "capture_time":
          va = a.captureTime ?? a.modifiedTime;
          vb = b.captureTime ?? b.modifiedTime;
          break;
        case "filename":
          va = a.filename.toLowerCase();
          vb = b.filename.toLowerCase();
          break;
        case "file_size":
          va = a.fileSize;
          vb = b.fileSize;
          break;
        case "modified_time":
          va = a.modifiedTime;
          vb = b.modifiedTime;
          break;
        case "rating":
          va = a.rating ?? 0;
          vb = b.rating ?? 0;
          break;
        case "pick_status":
          va = a.pickStatus ?? 0;
          vb = b.pickStatus ?? 0;
          break;
        default:
          va = a.captureTime ?? a.modifiedTime;
          vb = b.captureTime ?? b.modifiedTime;
      }

      const cmp = va < vb ? -1 : va > vb ? 1 : 0;
      return sortCriteria.order === "asc" ? cmp : -cmp;
    });

    return filtered;
  },
}));
