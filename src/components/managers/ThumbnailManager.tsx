import { useEffect, useRef, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useLibraryStore } from "../../store/useLibraryStore";
import { Invokes } from "../../utils/invokes";

/// Manager component that handles thumbnail preloading for the grid view.
/// Uses refs to keep callback identity stable and avoid re-render cascades.
export default function ThumbnailManager() {
  const imageListRef = useRef(useLibraryStore.getState().imageList);
  const cacheRef = useRef(useLibraryStore.getState().thumbnailCache);
  const preloadingRef = useRef<Set<string>>(new Set());

  // Keep refs in sync with store (no re-render triggered by this component)
  useEffect(() => {
    const unsub = useLibraryStore.subscribe(
      (state) => {
        imageListRef.current = state.imageList;
        cacheRef.current = state.thumbnailCache;
      }
    );
    return unsub;
  }, []);

  // Stable callback — reads latest data from refs
  const preloadRange = useCallback(
    (startIdx: number, endIdx: number) => {
      const imageList = imageListRef.current;
      const thumbnailCache = cacheRef.current;
      const toPreload: string[] = [];
      for (let i = startIdx; i <= endIdx && i < imageList.length; i++) {
        const path = imageList[i].path;
        if (!thumbnailCache[path] && !preloadingRef.current.has(path)) {
          toPreload.push(path);
          preloadingRef.current.add(path);
        }
      }
      if (toPreload.length > 0) {
        invoke(Invokes.PreloadThumbnails, { paths: toPreload }).catch(() => {});
      }
    },
    [] // stable — never changes
  );

  // Register global hook once
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__lens_preload_thumbnails = preloadRange;
    return () => {
      delete (window as unknown as Record<string, unknown>).__lens_preload_thumbnails;
    };
  }, [preloadRange]);

  return null;
}

/// Hook to trigger thumbnail preload from any component.
/// Returns a stable callback that delegates to ThumbnailManager's global preload.
export function useThumbnailPreload() {
  return useCallback((startIdx: number, endIdx: number) => {
    const fn = (window as unknown as Record<string, unknown>)
      .__lens_preload_thumbnails as
      | ((a: number, b: number) => void)
      | undefined;
    fn?.(startIdx, endIdx);
  }, []);
}
