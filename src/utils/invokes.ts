/// Centralized Tauri command name constants.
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
  RenameFile: "rename_file",
  DeleteFiles: "delete_files",

  // Thumbnails
  GetThumbnail: "get_thumbnail",
  PreloadThumbnails: "preload_thumbnails",
  CancelThumbnailGeneration: "cancel_thumbnail_generation",
} as const;

export type InvokeName = (typeof Invokes)[keyof typeof Invokes];
