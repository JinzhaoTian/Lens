import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useSettingsStore } from "../../store/useSettingsStore";
import { useLibraryStore } from "../../store/useLibraryStore";
import { useUIStore } from "../../store/useUIStore";
import { useProcessStore } from "../../store/useProcessStore";
import { Invokes } from "../../utils/invokes";
import { applyTheme, DEFAULT_THEME_ID, Theme } from "../../utils/themes";
import type { AppSettings } from "../../store/useSettingsStore";
import type { FolderNode } from "../../store/useLibraryStore";

/// Build FolderNode trees from a list of user root folder paths.
/// Each root becomes a top-level node whose children are its immediate subdirs.
async function buildFolderTrees(rootFolders: string[]): Promise<FolderNode[]> {
  if (!rootFolders.length) return [];
  const results = await Promise.all(
    rootFolders.map(async (path) => {
      const name = path.replace(/\\/g, "/").split("/").filter(Boolean).pop() ?? path;
      const children = await invoke<FolderNode[]>(Invokes.GetFolderTree, { rootPath: path }).catch(() => []);
      return { name, path, children, imageCount: null, isExpanded: false, isPinned: false, isScanned: true } as FolderNode;
    })
  );
  return results;
}

/// Manager component that handles app initialization.
/// Mounted once at startup — returns null (non-rendering).
/// Pattern adapted from RapidRAW's ImageLoaderManager.
export default function InitializationManager() {
  const { setAppSettings, setSupportedFileTypes } = useSettingsStore();
  const { setLayoutReady } = useUIStore();
  const { setRootFolders, setPinnedFolders, setImageList, setFolderTrees } = useLibraryStore();

  useEffect(() => {
    (async () => {
      try {
        await invoke(Invokes.FrontendReady);

        const settings = await invoke<AppSettings>(Invokes.LoadSettings);
        setAppSettings(settings);
        setRootFolders(settings.rootFolders);
        setPinnedFolders(settings.pinnedFolders);

        // Build folder trees from the user's root folders only
        const trees = await buildFolderTrees(settings.rootFolders);
        setFolderTrees(trees);

        // Apply theme
        const themeId = (settings.theme as Theme) || DEFAULT_THEME_ID;
        applyTheme(themeId);
        // Enable smooth color transitions after initial paint
        setTimeout(() => {
          document.documentElement.classList.add("enable-color-transitions");
        }, 200);

        const types = await invoke<string[]>(Invokes.GetSupportedFileTypes);
        setSupportedFileTypes(types);

        // Restore last folder if available
        if (settings.lastFolderPath) {
          await invoke(Invokes.OpenFolder, {
            path: settings.lastFolderPath,
            sortBy: settings.defaultSortBy,
            sortOrder: settings.defaultSortOrder,
          }).then((images) => setImageList(images as never));
        }
      } catch (err) {
        console.error("Initialization error:", err);
      } finally {
        setLayoutReady(true);
      }
    })();
  }, []);

  // Listen to Tauri events (extracted from useTauriListeners pattern)
  useEffect(() => {
    const unlisteners: Array<() => void> = [];

    listen<{ current: number; total: number; stage: string }>(
      "scan-progress",
      (event) => useProcessStore.getState().setScanProgress(event.payload)
    ).then((fn) => unlisteners.push(fn));

    listen<{ current: number; total: number }>(
      "thumbnail-progress",
      (event) => useProcessStore.getState().setThumbnailProgress(event.payload)
    ).then((fn) => unlisteners.push(fn));

    listen<{ path: string; data: string }>(
      "thumbnail-generated",
      (event) => useLibraryStore.getState().setThumbnailCache(event.payload.path, event.payload.data)
    ).then((fn) => unlisteners.push(fn));

    listen<{ paths: string[]; folder?: string }>(
      "files-changed",
      async (event) => {
        const store = useLibraryStore.getState();
        // Refresh folder tree from user's root folders
        buildFolderTrees(store.rootFolders)
          .then((trees) => store.setFolderTrees(trees))
          .catch(() => {});
        // Refresh image list if we have a current folder
        const folder = event.payload.folder || store.currentFolderPath;
        if (folder) {
          const images = await invoke(Invokes.OpenFolder, {
            path: folder,
            sortBy: "capture_time",
            sortOrder: "desc",
          }).catch(() => null);
          if (images && Array.isArray(images)) {
            store.setImageList(images as never);
          }
        }
      }
    ).then((fn) => unlisteners.push(fn));

    listen<{ path: string; count: number }>(
      "scan-complete",
      async (event) => {
        const store = useLibraryStore.getState();
        if (store.currentFolderPath === event.payload.path) {
          const images = await invoke(Invokes.OpenFolder, {
            path: event.payload.path,
            sortBy: "capture_time",
            sortOrder: "desc",
          }).catch(() => null);
          if (images && Array.isArray(images)) {
            store.setImageList(images as never);
          }
        }
      }
    ).then((fn) => unlisteners.push(fn));

    return () => { unlisteners.forEach((fn) => fn()); };
  }, []);

  return null;
}
