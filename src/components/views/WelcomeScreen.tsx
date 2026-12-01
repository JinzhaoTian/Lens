import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { Folder, RefreshCw, Settings } from "lucide-react";
import { useUIStore } from "../../store/useUIStore";
import { useLibraryStore } from "../../store/useLibraryStore";
import { useSettingsStore } from "../../store/useSettingsStore";
import { Invokes } from "../../utils/invokes";

interface WelcomeScreenProps {
  onFolderOpened: () => void;
}

export default function WelcomeScreen({ onFolderOpened }: WelcomeScreenProps) {
  const [isOpening, setIsOpening] = useState(false);

  const setCurrentFolder = useLibraryStore((s) => s.setCurrentFolder);
  const setImageList = useLibraryStore((s) => s.setImageList);
  const setViewLoading = useLibraryStore((s) => s.setViewLoading);
  const setRootFolders = useLibraryStore((s) => s.setRootFolders);
  const rootFolders = useLibraryStore((s) => s.rootFolders);
  const appSettings = useSettingsStore((s) => s.appSettings);

  const hasLastSession = !!(appSettings.lastFolderPath || appSettings.rootFolders?.length);

  const openFolderPath = async (path: string) => {
    setCurrentFolder(path);
    setViewLoading(true);

    if (!rootFolders.includes(path)) {
      const newRoots = [...rootFolders, path];
      setRootFolders(newRoots);
      invoke(Invokes.SaveSettings, {
        settings: { ...appSettings, rootFolders: newRoots, lastFolderPath: path },
      }).catch(console.error);
    }

    await invoke(Invokes.ScanFolder, { path }).catch((err) => {
      console.warn("Scan warning:", err);
    });

    const images = await invoke(Invokes.OpenFolder, {
      path,
      sortBy: appSettings.defaultSortBy || "capture_time",
      sortOrder: appSettings.defaultSortOrder || "desc",
    });

    setImageList(images as never);
    setViewLoading(false);
  };

  const handleOpenFolder = async () => {
    try {
      setIsOpening(true);
      const selectedPath = await open({
        directory: true,
        multiple: false,
        title: "Select a photo folder",
      });
      if (!selectedPath || typeof selectedPath !== "string") {
        setIsOpening(false);
        return;
      }
      await openFolderPath(selectedPath);
      onFolderOpened();
    } catch (err) {
      console.error("Failed to open folder:", err);
    } finally {
      setIsOpening(false);
    }
  };

  const handleContinueSession = async () => {
    try {
      setIsOpening(true);
      const lastPath = appSettings.lastFolderPath;
      const roots = appSettings.rootFolders;
      if (roots && roots.length > 0) {
        setRootFolders(roots);
        await openFolderPath(lastPath || roots[0]);
      } else if (lastPath) {
        await openFolderPath(lastPath);
      }
      onFolderOpened();
    } catch (err) {
      console.error("Failed to continue session:", err);
    } finally {
      setIsOpening(false);
    }
  };

  return (
    <div className="flex-1 flex h-full bg-transparent">
      <div className="flex w-full h-full bg-bg-secondary rounded-lg border border-border-color/25 overflow-hidden">
        {/* Left half — placeholder image area */}
        <div className="w-1/2 hidden md:flex relative overflow-hidden bg-bg-primary items-center justify-center">
          <div className="text-center opacity-20 select-none pointer-events-none">
            <p className="text-[120px] leading-none">📷</p>
          </div>
        </div>

        {/* Right half — actions */}
        <div className="w-full md:w-1/2 flex flex-col p-8 lg:p-16 overflow-y-auto">
          <div className="my-auto text-left">
            <h1 className="text-4xl font-bold text-text-primary mb-3">Lens</h1>
            <p className="text-base text-text-secondary font-normal mb-10">
              {hasLastSession ? (
                <>
                  Welcome back!
                  <br />
                  Continue where you left off or start a new session.
                </>
              ) : (
                <>
                  High-performance local photo manager.
                  <br />
                  Open a folder to get started.
                </>
              )}
            </p>

            <div className="flex flex-col w-full max-w-xs gap-4">
              {hasLastSession && (
                <button
                  disabled={isOpening}
                  onClick={handleContinueSession}
                  className="rounded-md h-11 w-full flex justify-center items-center gap-2 bg-white text-black font-semibold text-sm shadow-md hover:bg-white/90 transition-colors disabled:opacity-50"
                >
                  <RefreshCw size={18} />
                  {isOpening ? "Loading..." : "Continue Session"}
                </button>
              )}

              <div className="flex items-center gap-2">
                <button
                  disabled={isOpening}
                  onClick={handleOpenFolder}
                  className={`rounded-md grow flex justify-center items-center gap-2 h-11 text-sm font-semibold shadow-md transition-colors disabled:opacity-50 ${
                    hasLastSession
                      ? "bg-surface text-text-primary hover:bg-white/10"
                      : "bg-white text-black hover:bg-white/90"
                  }`}
                >
                  <Folder size={18} />
                  {isOpening ? "Opening..." : hasLastSession ? "Change Folder" : "Open Folder"}
                </button>
                <button
                  onClick={() => useUIStore.getState().openSettings()}
                  className="px-3 h-11 rounded-md bg-surface text-text-primary hover:bg-white/10 transition-colors shadow-md flex items-center justify-center"
                  title="Settings"
                >
                  <Settings size={18} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
