import { useEffect, useCallback, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { useUIStore } from "./store/useUIStore";
import { useLibraryStore } from "./store/useLibraryStore";
import { useLoupeStore } from "./store/useLoupeStore";
import { useSettingsStore } from "./store/useSettingsStore";
import { Invokes } from "./utils/invokes";
import InitializationManager from "./components/managers/InitializationManager";
import ThumbnailManager from "./components/managers/ThumbnailManager";
import TitleBar from "./window/TitleBar";
import FolderTree from "./components/panel/FolderTree";
import GridView from "./components/views/GridView";
import LoupeView from "./components/views/LoupeView";
import FilterBar from "./components/views/FilterBar";
import BottomBar from "./components/panel/BottomBar";
import WelcomeScreen from "./components/views/WelcomeScreen";
import SettingsPanel from "./components/panel/SettingsPanel";
import CopyPasteSettingsModal from "./components/modals/CopyPasteSettingsModal";
import DeleteConfirmModal from "./components/modals/DeleteConfirmModal";
import { Folder, Home, Settings } from "lucide-react";
import { ToastContainer, Slide } from "react-toastify";

function App() {
  const activeView = useUIStore((s) => s.activeView);
  const isLeftPanelVisible = useUIStore((s) => s.isLeftPanelVisible);
  const isLayoutReady = useUIStore((s) => s.isLayoutReady);
  const selectedPaths = useLibraryStore((s) => s.selectedPaths);
  const imageList = useLibraryStore((s) => s.imageList);
  const currentFolderPath = useLibraryStore((s) => s.currentFolderPath);
  const setCurrentFolder = useLibraryStore((s) => s.setCurrentFolder);
  const setImageList = useLibraryStore((s) => s.setImageList);
  const setViewLoading = useLibraryStore((s) => s.setViewLoading);
  const rootFolders = useLibraryStore((s) => s.rootFolders);
  const setRootFolders = useLibraryStore((s) => s.setRootFolders);
  const setFolderTrees = useLibraryStore((s) => s.setFolderTrees);
  const appSettings = useSettingsStore((s) => s.appSettings);

  const hasOpenedFolder = currentFolderPath !== null && imageList.length > 0;
  const [showWelcome, setShowWelcome] = useState(!hasOpenedFolder);

  useEffect(() => {
    if (hasOpenedFolder) setShowWelcome(false);
  }, [hasOpenedFolder]);

  const openFolderDialog = useCallback(async () => {
    try {
      const selectedPath = await open({
        directory: true,
        multiple: false,
        title: "Select a photo folder",
      });

      if (!selectedPath || typeof selectedPath !== "string") return;

      setCurrentFolder(selectedPath);
      setViewLoading(true);
      setShowWelcome(false);

      if (!rootFolders.includes(selectedPath)) {
        const newRoots = [...rootFolders, selectedPath];
        setRootFolders(newRoots);
        invoke(Invokes.SaveSettings, {
          settings: { ...appSettings, rootFolders: newRoots, lastFolderPath: selectedPath },
        }).catch(console.error);
      }

      await invoke(Invokes.ScanFolder, { path: selectedPath }).catch((err) => {
        console.warn("Scan warning:", err);
      });

      const images = await invoke(Invokes.OpenFolder, {
        path: selectedPath,
        sortBy: appSettings.defaultSortBy || "capture_time",
        sortOrder: appSettings.defaultSortOrder || "desc",
      });

      setImageList(Array.isArray(images) ? (images as never) : ([] as never));

      // Refresh sidebar tree — build nodes from user's root folders only
      const newRoots = useLibraryStore.getState().rootFolders;
      const trees = await Promise.all(
        newRoots.map(async (p) => {
          const name = p.replace(/\\/g, "/").split("/").filter(Boolean).pop() ?? p;
          const children = await invoke(Invokes.GetFolderTree, { rootPath: p }).catch(() => []);
          return {
            name,
            path: p,
            children,
            imageCount: null,
            isExpanded: false,
            isPinned: false,
            isScanned: true,
          };
        })
      );
      setFolderTrees(trees as never);
    } catch (err) {
      console.error("Failed to open folder:", err);
      setImageList([] as never);
    } finally {
      setViewLoading(false);
    }
  }, [rootFolders, appSettings, setCurrentFolder, setImageList, setViewLoading, setRootFolders]);

  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      const key = e.key.toUpperCase();

      if ((e.ctrlKey || e.metaKey) && key === ",") {
        e.preventDefault();
        useUIStore.getState().openSettings();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && key === "O") {
        e.preventDefault();
        openFolderDialog();
        return;
      }

      if (activeView === "loupe") {
        if (key === "ESCAPE" || key === "G") {
          useUIStore.getState().setActiveView("library");
          useLoupeStore.getState().closeLoupe();
        }
        return;
      }

      switch (key) {
        case "G":
          useUIStore.getState().setActiveView("library");
          break;
        case "E":
          if (imageList.length > 0) {
            const activePath = useLibraryStore.getState().activePath;
            const idx = imageList.findIndex((f) => f.path === activePath);
            useUIStore.getState().setActiveView("loupe");
            useLoupeStore.getState().openImage(idx >= 0 ? idx : 0, imageList);
          }
          break;
        case "DELETE":
          if (selectedPaths.size > 0)
            useUIStore.getState().openDeleteConfirm(Array.from(selectedPaths));
          break;
        case "A":
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            useLibraryStore.getState().selectAll();
          }
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeView, selectedPaths, imageList, openFolderDialog]);

  return (
    <div className="h-screen w-screen flex flex-col bg-bg-primary text-text-primary overflow-hidden">
      <InitializationManager />
      <ThumbnailManager />

      {!isLayoutReady ? (
        <div className="flex-1 flex items-center justify-center bg-bg-primary">
          <div className="text-center">
            <p className="text-4xl mb-4">📷</p>
            <p className="text-lg text-text-secondary">Lens</p>
            <p className="text-sm text-text-secondary mt-2 animate-pulse">Loading...</p>
          </div>
        </div>
      ) : showWelcome ? (
        <>
          <TitleBar />
          <div className="flex-1 flex flex-col overflow-hidden px-2 pb-2 min-h-0">
            <WelcomeScreen onFolderOpened={() => setShowWelcome(false)} />
          </div>
        </>
      ) : (
        <>
          <TitleBar />

          {/* Main content area — padded, flex row */}
          <div className="flex-1 flex overflow-hidden px-2 pb-2 gap-2 min-h-0">
            {/* Left sidebar */}
            {isLeftPanelVisible && (
              <aside className="w-60 shrink-0 flex flex-col bg-bg-secondary rounded-lg overflow-hidden border border-border-color/25">
                <FolderTree onOpenFolder={openFolderDialog} />
              </aside>
            )}

            {/* Centre column: library panel + bottom bar */}
            <div className="flex-1 flex flex-col min-w-0 gap-2 min-h-0">
              {/* Library panel */}
              <div className="flex-1 flex flex-col min-w-0 bg-bg-secondary rounded-lg overflow-hidden border border-border-color/25 min-h-0">
                {/* Library header */}
                <header className="px-4 py-3 shrink-0 flex justify-between items-center border-b border-border-color/40">
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-text-primary">Library</p>
                    {currentFolderPath && (
                      <p className="text-xs text-text-secondary truncate">{currentFolderPath}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      className="h-9 w-9 rounded-md bg-surface flex items-center justify-center hover:bg-white/10 transition-colors"
                      onClick={openFolderDialog}
                      title="Add folder (Ctrl+O)"
                    >
                      <Folder size={16} className="text-text-secondary" />
                    </button>
                    <button
                      className="h-9 w-9 rounded-md bg-surface flex items-center justify-center hover:bg-white/10 transition-colors"
                      onClick={() => setShowWelcome(true)}
                      title="Go home"
                    >
                      <Home size={16} className="text-text-secondary" />
                    </button>
                    <button
                      className="h-9 w-9 rounded-md bg-surface flex items-center justify-center hover:bg-white/10 transition-colors"
                      onClick={() => useUIStore.getState().openSettings()}
                      title="Settings (Ctrl+,)"
                    >
                      <Settings size={16} className="text-text-secondary" />
                    </button>
                  </div>
                </header>

                {/* Filter bar */}
                <div className="h-10 border-b border-border-color/40 shrink-0 flex items-center">
                  <FilterBar />
                </div>

                {/* Content */}
                <div className="flex-1 overflow-hidden">
                  {activeView === "loupe" ? <LoupeView /> : <GridView />}
                </div>
              </div>

              {/* Bottom bar */}
              <BottomBar />
            </div>
          </div>
        </>
      )}

      <DeleteConfirmModal />
      <SettingsPanel />
      <CopyPasteSettingsModal />
      <ToastContainer
        position="bottom-right"
        autoClose={5000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable={false}
        pauseOnHover
        theme="dark"
        transition={Slide}
        toastClassName={() =>
          "relative flex min-h-16 p-4 rounded-lg justify-between overflow-hidden cursor-pointer mb-4 bg-surface! text-text-primary! border! border-border-color! shadow-2xl! max-w-[420px]!"
        }
      />
    </div>
  );
}

export default App;
