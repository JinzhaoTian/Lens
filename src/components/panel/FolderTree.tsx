import { useState, useMemo, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Folder,
  FolderOpen,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ChevronLeft,
  Search,
  X,
  Plus,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import clsx from "clsx";
import { useLibraryStore, type FolderNode } from "../../store/useLibraryStore";
import { useSettingsStore } from "../../store/useSettingsStore";
import { Invokes } from "../../utils/invokes";

// ── helpers ──────────────────────────────────────────────────────────────

function filterTree(node: FolderNode, query: string): FolderNode | null {
  const lower = query.toLowerCase();
  const isMatch = node.name.toLowerCase().includes(lower);
  const filteredChildren = node.children
    .map((c) => filterTree(c, query))
    .filter((c): c is FolderNode => c !== null);
  if (isMatch || filteredChildren.length > 0) return { ...node, children: filteredChildren };
  return null;
}

function getAutoExpandedPaths(node: FolderNode, paths: Set<string>) {
  if (node.children.length > 0) {
    paths.add(node.path);
    node.children.forEach((c) => getAutoExpandedPaths(c, paths));
  }
}

// ── SectionHeader ─────────────────────────────────────────────────────────

function SectionHeader({
  title,
  isOpen,
  onToggle,
}: {
  title: string;
  isOpen: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      className="flex items-center w-full px-1 py-1.5 cursor-pointer select-none text-xs font-bold text-text-secondary"
      onClick={onToggle}
    >
      <div className="p-0.5 rounded-md transition-colors">
        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </div>
      <span className="ml-1 uppercase tracking-wider">{title}</span>
    </div>
  );
}

// ── TreeNode ──────────────────────────────────────────────────────────────

interface TreeNodeProps {
  node: FolderNode;
  expandedFolders: Set<string>;
  selectedPath: string | null;
  onSelect: (path: string) => void;
  onToggle: (path: string) => void;
  onLoadChildren: (path: string) => Promise<FolderNode[]>;
  isInstantTransition?: boolean;
}

interface VisibleProps {
  index: number;
  total: number;
}

const itemVariants = {
  hidden: { opacity: 0, x: -15 },
  visible: ({ index, total }: VisibleProps) => ({
    opacity: 1,
    x: 0,
    transition: { duration: 0.25, delay: total < 8 ? index * 0.05 : 0 },
  }),
  exit: { opacity: 0, x: -15, transition: { duration: 0.2 } },
};

const containerVariants = {
  closed: { height: 0, opacity: 0, transition: { duration: 0.2, ease: "easeInOut" } },
  open: { height: "auto", opacity: 1, transition: { duration: 0.25, ease: "easeInOut" } },
};

function TreeNode({
  node,
  expandedFolders,
  selectedPath,
  onSelect,
  onToggle,
  onLoadChildren,
  isInstantTransition = false,
}: TreeNodeProps) {
  const [localChildren, setLocalChildren] = useState<FolderNode[]>(node.children);
  const [isLoadingChildren, setIsLoadingChildren] = useState(false);

  const isExpanded = expandedFolders.has(node.path);
  const isSelected = node.path === selectedPath;
  const hasChildren = node.isScanned || localChildren.length > 0;

  const handleIconClick = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!hasChildren) return;
      if (!isExpanded && localChildren.length === 0) {
        setIsLoadingChildren(true);
        const children = await onLoadChildren(node.path);
        setLocalChildren(children);
        setIsLoadingChildren(false);
      }
      onToggle(node.path);
    },
    [hasChildren, isExpanded, localChildren.length, onLoadChildren, onToggle, node.path]
  );

  const iconKey = isExpanded ? "open" : "closed";

  return (
    <div>
      <div
        className={clsx(
          "flex items-center gap-2 p-1.5 rounded-md transition-colors cursor-pointer",
          isSelected ? "bg-surface" : "hover:bg-white/5"
        )}
        onClick={() => onSelect(node.path)}
      >
        {/* Folder icon — clickable to expand */}
        <div
          className="relative w-5 h-5 flex items-center justify-center p-0.5 rounded-sm text-text-secondary shrink-0"
          onClick={handleIconClick}
        >
          {isLoadingChildren ? (
            <span className="animate-spin text-[10px]">⟳</span>
          ) : (
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={iconKey}
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.5 }}
                transition={{ duration: 0.15 }}
                className="absolute"
              >
                {isExpanded ? <FolderOpen size={16} /> : <Folder size={16} />}
              </motion.div>
            </AnimatePresence>
          )}
        </div>

        {/* Name */}
        <span
          className="truncate select-none flex-1 text-sm text-text-primary"
          onDoubleClick={(e) => {
            e.stopPropagation();
            if (hasChildren) handleIconClick(e);
          }}
        >
          {node.name}
        </span>

        {/* Chevron */}
        {hasChildren && (
          <div
            className="p-0.5 rounded-sm hover:bg-surface/50 text-text-secondary shrink-0"
            onClick={handleIconClick}
          >
            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </div>
        )}
      </div>

      {/* Children */}
      <AnimatePresence initial={false}>
        {hasChildren && isExpanded && localChildren.length > 0 && (
          <motion.div
            key="children"
            variants={containerVariants}
            initial={isInstantTransition ? "open" : "closed"}
            animate="open"
            exit="closed"
            className="pl-1 border-l-[1.5px] border-border-color/50 ml-3.75 overflow-hidden"
          >
            <div className="py-1">
              <AnimatePresence>
                {localChildren.map((child, index) => (
                  <motion.div
                    key={child.path}
                    variants={itemVariants}
                    initial={isInstantTransition ? "visible" : "hidden"}
                    animate="visible"
                    exit="exit"
                    custom={{ index, total: localChildren.length }}
                    layout={isInstantTransition ? false : "position"}
                  >
                    <TreeNode
                      node={child}
                      expandedFolders={expandedFolders}
                      selectedPath={selectedPath}
                      onSelect={onSelect}
                      onToggle={onToggle}
                      onLoadChildren={onLoadChildren}
                      isInstantTransition={isInstantTransition}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── FolderTree ────────────────────────────────────────────────────────────

interface FolderTreeProps {
  onOpenFolder: () => void;
}

export default function FolderTree({ onOpenFolder }: FolderTreeProps) {
  const {
    folderTrees,
    currentFolderPath,
    expandedFolders,
    toggleExpandedFolder,
    setCurrentFolder,
    setImageList,
    setViewLoading,
  } = useLibraryStore();
  const appSettings = useSettingsStore((s) => s.appSettings);

  const [searchQuery, setSearchQuery] = useState("");
  const [isVisible, setIsVisible] = useState(true);
  const [isHovering, setIsHovering] = useState(false);
  const [isFolderSectionOpen, setIsFolderSectionOpen] = useState(true);

  const isSearching = searchQuery.trim().length > 1;

  const filteredTrees = useMemo(() => {
    if (!isSearching) return folderTrees;
    return folderTrees
      .map((t) => filterTree(t, searchQuery.trim()))
      .filter((t): t is FolderNode => t !== null);
  }, [folderTrees, searchQuery, isSearching]);

  const searchExpandedFolders = useMemo(() => {
    if (!isSearching) return new Set<string>();
    const paths = new Set<string>();
    filteredTrees.forEach((t) => getAutoExpandedPaths(t, paths));
    return paths;
  }, [filteredTrees, isSearching]);

  const effectiveExpanded = useMemo(
    () => new Set([...expandedFolders, ...searchExpandedFolders]),
    [expandedFolders, searchExpandedFolders]
  );

  const loadChildren = useCallback(async (path: string): Promise<FolderNode[]> => {
    try {
      return await invoke<FolderNode[]>(Invokes.GetFolderTree, { rootPath: path });
    } catch {
      return [];
    }
  }, []);

  const handleSelect = useCallback(
    async (path: string) => {
      if (path === currentFolderPath) return;
      setCurrentFolder(path);
      setViewLoading(true);
      try {
        await invoke(Invokes.ScanFolder, { path }).catch(() => {});
        const images = await invoke(Invokes.OpenFolder, {
          path,
          sortBy: appSettings?.defaultSortBy || "capture_time",
          sortOrder: appSettings?.defaultSortOrder || "desc",
        });
        setImageList(images as never);
      } catch (err) {
        console.error("Failed to open folder:", err);
      } finally {
        setViewLoading(false);
      }
    },
    [currentFolderPath, setCurrentFolder, setImageList, setViewLoading, appSettings]
  );

  return (
    <div
      className="relative flex flex-col h-full"
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
    >
      {/* Collapsed state — show expand button */}
      {!isVisible && (
        <button
          className="absolute top-1/2 -translate-y-1/2 right-1 w-6 h-10 hover:bg-white/5 rounded-md flex items-center justify-center z-30"
          onClick={() => setIsVisible(true)}
        >
          <ChevronRight size={16} className="text-text-secondary" />
        </button>
      )}

      {isVisible && (
        <div className="flex flex-col h-full p-2">
          {/* Search bar row */}
          <div className="pt-1 pb-2">
            <div className="flex items-center gap-1.5">
              <AnimatePresence>
                {isHovering && (
                  <motion.button
                    initial={{ width: 0, opacity: 0, paddingLeft: 0, paddingRight: 0 }}
                    animate={{ width: 36, opacity: 1, paddingLeft: 10, paddingRight: 10 }}
                    exit={{ width: 0, opacity: 0, paddingLeft: 0, paddingRight: 0 }}
                    transition={{ duration: 0.2, ease: "easeInOut" }}
                    className="bg-surface rounded-md hover:bg-white/10 flex items-center justify-center shrink-0 overflow-hidden py-2 transition-colors"
                    onClick={() => setIsVisible(false)}
                  >
                    <ChevronLeft size={17} className="text-text-secondary shrink-0" />
                  </motion.button>
                )}
              </AnimatePresence>
              <div className="relative flex-1 min-w-0">
                <Search
                  size={14}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-secondary"
                />
                <input
                  type="text"
                  placeholder="Search folders..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-surface border border-transparent rounded-md pl-8 pr-7 py-2 text-sm focus:outline-none text-text-primary placeholder:text-text-secondary"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-full hover:bg-white/10"
                  >
                    <X size={14} className="text-text-secondary" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Tree content */}
          <div className="flex-1 overflow-y-auto">
            {/* BASE FOLDER section */}
            {filteredTrees.length > 0 && (
              <>
                <SectionHeader
                  title="Base Folder"
                  isOpen={isFolderSectionOpen}
                  onToggle={() => setIsFolderSectionOpen((v) => !v)}
                />
                <AnimatePresence initial={false}>
                  {isFolderSectionOpen && (
                    <motion.div
                      key="folder-section"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: "easeInOut" }}
                      className="overflow-hidden"
                    >
                      <div className="pt-1">
                        <AnimatePresence>
                          {filteredTrees.map((tree, index) => (
                            <motion.div
                              key={tree.path}
                              variants={itemVariants}
                              initial={isSearching ? "visible" : "hidden"}
                              animate="visible"
                              exit="exit"
                              custom={{ index, total: filteredTrees.length }}
                              layout={isSearching ? false : "position"}
                            >
                              <TreeNode
                                node={tree}
                                expandedFolders={effectiveExpanded}
                                selectedPath={currentFolderPath}
                                onSelect={handleSelect}
                                onToggle={toggleExpandedFolder}
                                onLoadChildren={loadChildren}
                                isInstantTransition={isSearching}
                              />
                            </motion.div>
                          ))}
                        </AnimatePresence>

                        {/* Add folder button — appears on hover */}
                        <AnimatePresence initial={false}>
                          {isHovering && !isSearching && (
                            <motion.div
                              layout="position"
                              initial={{ opacity: 0, height: 0, overflow: "hidden" }}
                              animate={{ opacity: 1, height: "auto", overflow: "hidden" }}
                              exit={{ opacity: 0, height: 0, overflow: "hidden" }}
                              transition={{ duration: 0.2 }}
                            >
                              <div
                                className="flex items-center gap-2 p-1.5 mt-1 rounded-md transition-colors opacity-60 hover:opacity-100 hover:bg-white/5 cursor-pointer text-sm text-text-primary"
                                onClick={onOpenFolder}
                              >
                                <div className="w-5 h-5 flex items-center justify-center ml-0.5 shrink-0">
                                  <Plus size={15} />
                                </div>
                                <span className="select-none">Add Folder</span>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}

            {/* Empty / loading states */}
            {folderTrees.length === 0 && !isSearching && (
              <p className="p-2 text-sm text-text-secondary">Open a folder to get started.</p>
            )}
            {isSearching && filteredTrees.length === 0 && (
              <p className="p-2 text-sm text-text-secondary">No folders found.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
