import { useState, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useUIStore } from "../../store/useUIStore";
import { useLibraryStore } from "../../store/useLibraryStore";
import { Invokes } from "../../utils/invokes";

/// Confirmation modal for deleting files.
/// Shows a list of files to be deleted and handles the trash operation.
export default function DeleteConfirmModal() {
  const { isOpen, paths, onConfirm } = useUIStore((s) => s.deleteConfirmModal);
  const closeDeleteConfirm = useUIStore((s) => s.closeDeleteConfirm);
  const setImageList = useLibraryStore((s) => s.setImageList);
  const clearSelection = useLibraryStore((s) => s.clearSelection);

  const [isDeleting, setIsDeleting] = useState(false);
  const [result, setResult] = useState<{
    success: number;
    failed: { path: string; error: string }[];
  } | null>(null);

  const handleDelete = useCallback(async () => {
    setIsDeleting(true);
    try {
      const res = await invoke<{ success: number; failed: { path: string; error: string }[] }>(
        Invokes.DeleteFiles,
        { paths }
      );
      setResult(res);

      // Refresh current folder
      const state = useLibraryStore.getState();
      if (state.currentFolderPath) {
        const updatedList = await invoke(Invokes.OpenFolder, {
          path: state.currentFolderPath,
        }).catch(() => null);
        if (updatedList) {
          setImageList(updatedList as never);
        }
      }

      clearSelection();
      onConfirm?.();
    } catch (err) {
      console.error("Delete error:", err);
    } finally {
      setIsDeleting(false);
    }
  }, [paths, setImageList, clearSelection, onConfirm]);

  const handleClose = useCallback(() => {
    closeDeleteConfirm();
    setResult(null);
  }, [closeDeleteConfirm]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-bg-secondary border border-border-color rounded-lg shadow-2xl w-96 max-w-[90vw] overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-border-color flex items-center justify-between">
          <h3 className="text-sm font-semibold text-red-400">
            {result ? "Delete Result" : "Confirm Delete"}
          </h3>
          <button
            className="text-text-secondary hover:text-white text-sm"
            onClick={handleClose}
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="px-4 py-3">
          {result ? (
            <div className="space-y-2">
              <p className="text-sm">
                <span className="text-green-400">✓ {result.success} deleted</span>
                {result.failed.length > 0 && (
                  <span className="text-red-400">
                    {" "}✗ {result.failed.length} failed
                  </span>
                )}
              </p>
              {result.failed.length > 0 && (
                <div className="max-h-32 overflow-y-auto text-xs text-text-secondary">
                  {result.failed.map((f, i) => (
                    <div key={i} className="truncate py-0.5">
                      {f.path}: {f.error}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-text-secondary">
                Move <span className="text-white font-medium">{paths.length}</span> file
                {paths.length !== 1 ? "s" : ""} to the recycle bin?
              </p>
              <div className="max-h-40 overflow-y-auto text-xs text-text-secondary">
                {paths.slice(0, 10).map((p, i) => (
                  <div key={i} className="truncate py-0.5">
                    {p.replace(/\\/g, "/").split("/").pop() ?? p}
                  </div>
                ))}
                {paths.length > 10 && (
                  <div className="text-text-secondary italic mt-1">
                    ...and {paths.length - 10} more
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2 border-t border-border-color flex justify-end gap-2">
          {result ? (
            <button
              className="px-3 py-1.5 text-xs rounded bg-blue-500/20 text-blue-300 hover:bg-blue-500/30 transition-colors"
              onClick={handleClose}
            >
              OK
            </button>
          ) : (
            <>
              <button
                className="px-3 py-1.5 text-xs rounded hover:bg-white/10 text-text-secondary transition-colors"
                onClick={handleClose}
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                className="px-3 py-1.5 text-xs rounded bg-red-500/20 text-red-400 hover:bg-red-500/30 transition-colors disabled:opacity-50"
                onClick={handleDelete}
                disabled={isDeleting}
              >
                {isDeleting ? "Deleting..." : "Delete"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
