/// Centralized Tauri command name constants.
/// Pattern adapted from RapidRAW's AppProperties.tsx Invokes enum.
/// Prevents typos and enables IDE autocomplete for command names.
export const Invokes = {
  // System
  FrontendReady: "frontend_ready",
  LoadSettings: "load_settings",
  SaveSettings: "save_settings",
  GetSupportedFileTypes: "get_supported_file_types",

  // Folder operations
  GetFolderTree: "get_folder_tree",
  OpenFolder: "open_folder",
  CreateFolder: "create_folder",
  RenameFolder: "rename_folder",
  MoveFolder: "move_folder",
  DeleteFolder: "delete_folder",
  ScanFolder: "scan_folder",

  // File operations
  SetPickStatus: "set_pick_status",
  SetRating: "set_rating",
  SetColorLabel: "set_color_label",
  DeleteFiles: "delete_files",

  // Thumbnails
  GetThumbnail: "get_thumbnail",
  PreloadThumbnails: "preload_thumbnails",
  CancelThumbnailGeneration: "cancel_thumbnail_generation",

  // Search & Smart Collections
  Search: "search",
  GetSmartCollections: "get_smart_collections",
  SaveSmartCollection: "save_smart_collection",
  GetAllKeywords: "get_all_keywords",
} as const;

export type InvokeName = (typeof Invokes)[keyof typeof Invokes];
