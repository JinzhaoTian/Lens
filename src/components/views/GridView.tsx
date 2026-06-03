import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { FixedSizeGrid as Grid } from "react-window";
import { useLibraryStore } from "../../store/useLibraryStore";
import { useUIStore } from "../../store/useUIStore";
import { useLoupeStore } from "../../store/useLoupeStore";
import { useThumbnailPreload } from "../managers/ThumbnailManager";
import ThumbnailCard from "./ThumbnailCard";
import type { FileEntry } from "../../store/useLibraryStore";

const CARD_WIDTH = 256;
const CARD_HEIGHT = 288; // 256 + 32 for label area
const OVERSCAN = 2;

/// Memoized filter+sort to avoid infinite re-render loops from Zustand.
/// Computes a new filtered/sorted array only when the underlying data changes.
function useFilteredList(): FileEntry[] {
  const imageList = useLibraryStore((s) => s.imageList);
  const filterCriteria = useLibraryStore((s) => s.filterCriteria);
  const sortCriteria = useLibraryStore((s) => s.sortCriteria);

  return useMemo(() => {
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
    // Client-side search filter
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
  }, [imageList, filterCriteria, sortCriteria]);
}

/// Main grid view for browsing photos in a folder.
/// Uses react-window for virtualized scrolling.
export default function GridView() {
  const filteredList = useFilteredList();
  const isViewLoading = useLibraryStore((s) => s.isViewLoading);
  const selectedPaths = useLibraryStore((s) => s.selectedPaths);
  const activePath = useLibraryStore((s) => s.activePath);
  const selectPath = useLibraryStore((s) => s.selectPath);
  const clearSelection = useLibraryStore((s) => s.clearSelection);
  const setActiveView = useUIStore((s) => s.setActiveView);
  const openImage = useLoupeStore((s) => s.openImage);
  const preloadThumbnails = useThumbnailPreload();

  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ width: 800, height: 600 });
  const [lastClickedPath, setLastClickedPath] = useState<string | null>(null);

  // Observe container size
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        setContainerSize({ width, height });
      }
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const columnCount = Math.max(1, Math.floor(containerSize.width / CARD_WIDTH));
  const adjustedColWidth = containerSize.width / columnCount;
  const rowCount = Math.ceil(filteredList.length / columnCount);

  // Preload thumbnails for visible rows
  const handleItemsRendered = useCallback(
    ({ visibleRowStartIndex, visibleRowStopIndex }: { visibleRowStartIndex: number; visibleRowStopIndex: number }) => {
      const startIdx = visibleRowStartIndex * columnCount;
      const endIdx = Math.min((visibleRowStopIndex + OVERSCAN) * columnCount, filteredList.length - 1);
      preloadThumbnails(startIdx, endIdx);
    },
    [columnCount, filteredList.length, preloadThumbnails]
  );

  const handleCardClick = useCallback(
    (path: string, index: number, e: React.MouseEvent) => {
      if (e.ctrlKey || e.metaKey) {
        // Multi-select
        selectPath(path, true);
      } else if (e.shiftKey && lastClickedPath) {
        // Range select
        const lastIdx = filteredList.findIndex((f) => f.path === lastClickedPath);
        const start = Math.min(lastIdx, index);
        const end = Math.max(lastIdx, index);
        for (let i = start; i <= end; i++) {
          selectPath(filteredList[i].path, i !== start);
        }
      } else {
        // Single select
        clearSelection();
        selectPath(path, false);
      }
      setLastClickedPath(path);
    },
    [selectPath, clearSelection, filteredList, lastClickedPath]
  );

  const handleCardDoubleClick = useCallback(
    (index: number) => {
      setActiveView("loupe");
      openImage(index, filteredList);
    },
    [setActiveView, openImage, filteredList]
  );

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeIndex = filteredList.findIndex((f) => f.path === activePath);
      if (activeIndex === -1) return;

      let nextIndex = activeIndex;

      switch (e.key) {
        case "ArrowRight":
          nextIndex = Math.min(activeIndex + 1, filteredList.length - 1);
          break;
        case "ArrowLeft":
          nextIndex = Math.max(activeIndex - 1, 0);
          break;
        case "ArrowDown":
          nextIndex = Math.min(activeIndex + columnCount, filteredList.length - 1);
          break;
        case "ArrowUp":
          nextIndex = Math.max(activeIndex - columnCount, 0);
          break;
        case "Enter":
          setActiveView("loupe");
          openImage(activeIndex, filteredList);
          return;
        default:
          return;
      }

      e.preventDefault();
      if (e.shiftKey) {
        selectPath(filteredList[nextIndex].path, true);
      } else {
        clearSelection();
        selectPath(filteredList[nextIndex].path, false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activePath, filteredList, columnCount, selectPath, clearSelection, setActiveView, openImage]);

  const Cell = useCallback(
    ({ columnIndex, rowIndex, style }: { columnIndex: number; rowIndex: number; style: React.CSSProperties }) => {
      const index = rowIndex * columnCount + columnIndex;
      if (index >= filteredList.length) return null;

      const entry = filteredList[index];
      const isSelected = selectedPaths.has(entry.path);
      const isActive = activePath === entry.path;

      return (
        <div style={style}>
          <ThumbnailCard
            entry={entry}
            isSelected={isSelected}
            isActive={isActive}
            onClick={(e) => handleCardClick(entry.path, index, e)}
            onDoubleClick={() => handleCardDoubleClick(index)}
          />
        </div>
      );
    },
    [filteredList, selectedPaths, activePath, handleCardClick, handleCardDoubleClick]
  );

  if (isViewLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <p className="text-4xl mb-3 animate-bounce">🔍</p>
          <p className="text-lg text-text-secondary">
            Scanning folder...
          </p>
          <p className="text-sm text-text-secondary mt-2 animate-pulse">
            Indexing photos in this folder
          </p>
        </div>
      </div>
    );
  }

  if (filteredList.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <p className="text-4xl mb-3">📷</p>
          <p className="text-lg text-text-secondary">
            No photos to display
          </p>
          <p className="text-sm text-text-secondary mt-2">
            Select a folder or adjust your filters
          </p>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="flex-1 overflow-hidden" tabIndex={0}>
      <Grid
        columnCount={columnCount}
        columnWidth={adjustedColWidth}
        height={containerSize.height}
        rowCount={rowCount}
        rowHeight={CARD_HEIGHT}
        width={containerSize.width}
        overscanRowCount={OVERSCAN}
        onItemsRendered={handleItemsRendered}
      >
        {Cell}
      </Grid>
    </div>
  );
}
