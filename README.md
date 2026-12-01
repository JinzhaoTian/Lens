<div align="center">

# Lens

**A high-performance local photo manager built with Tauri v2, Rust, and React.**

[![CI](https://github.com/JinzhaoTian/Lens/actions/workflows/ci.yml/badge.svg)](https://github.com/JinzhaoTian/Lens/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/JinzhaoTian/Lens?include_prereleases&color=blue)](https://github.com/JinzhaoTian/Lens/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)](https://v2.tauri.app/)
[![Rust](https://img.shields.io/badge/Rust-2021-orange?logo=rust&logoColor=white)](https://www.rust-lang.org/)

English | [简体中文](./README_zh.md)

</div>

---

> **Status**: Lens is currently in early development (`v0.1.0`). APIs, UI, and features are actively evolving.

## Overview

**Lens** is a lightweight, fast, local-first desktop photo manager and viewer. It indexes your photo folders directly in memory with zero external database setup, generates cached WebP thumbnails across multiple Rust worker threads, and renders large photo libraries smoothly using virtualized grids.

<!--
Uncomment and replace with real screenshots once captured:
![Lens Library View](./docs/screenshots/library.png)
-->

## Features

- **Fast In-Memory Catalog**: Scans local folders in parallel (`walkdir` + `rayon`) with no external database required, paired with live filesystem watching (`notify`).
- **Broad Format & RAW+JPEG Pairing**: Recognizes standard image formats (`JPG`, `PNG`, `WebP`, `HEIC`, `AVIF`, `TIFF`, `GIF`, `BMP`) and major camera RAW formats (`CR2`, `CR3`, `NEF`, `ARW`, `DNG`, `RAF`, `ORF`, `RW2`, etc.), automatically linking matching RAW+JPEG pairs.
- **Two-Tier Thumbnail Pipeline**: Background Rust worker threads generate WebP thumbnails backed by both an in-memory LRU cache and a persistent BLAKE3-hashed disk cache.
- **Smooth Browsing Views**:
  - **Grid View**: Virtualized grid (`react-window`) with visible-row thumbnail preloading and multi-selection.
  - **Loupe View**: Distraction-free single-photo inspection with quick keyboard navigation and metadata bar.
- **Filtering, Sorting & Search**: Filter by file type (`All`, `RAW`, `JPEG`), sort by capture time, filename, or file size, and search by filename, camera model, or lens model.
- **Safe File & Folder Management**: Browse and manage folder trees, rename files/folders, and safely delete items to the system Trash / Recycle Bin.
- **Customizable Performance Settings**: Configure UI theme, thumbnail resolution, worker thread count, and LRU memory cache size.

## Installation

Pre-built installers for **macOS**, **Windows**, and **Linux** are published on the [GitHub Releases](https://github.com/JinzhaoTian/Lens/releases) page whenever a new version tag is pushed.

## Keyboard Shortcuts

| Shortcut | Context | Action |
| :--- | :--- | :--- |
| `Ctrl/Cmd + O` | Global | Open / add a photo folder |
| `Ctrl/Cmd + ,` | Global | Open Settings panel |
| `G` | Global / Loupe | Switch to Grid (Library) view |
| `E` | Grid | Open active photo in Loupe view |
| `Esc` | Loupe | Return to Grid view |
| `←` / `→` | Loupe | Previous / Next photo |
| `Ctrl/Cmd + A` | Grid | Select all photos in current folder |
| `Delete` | Grid | Move selected photos to Trash / Recycle Bin |

## Development

### Prerequisites

- **Node.js** `>= 20` and **npm**
- **Rust** (stable toolchain via [rustup](https://rustup.rs/))
- **Tauri v2 system dependencies** for your platform — see the [Tauri Prerequisites Guide](https://v2.tauri.app/start/prerequisites/)

### Run Locally

```bash
# 1. Clone the repository
git clone https://github.com/JinzhaoTian/Lens.git
cd Lens

# 2. Install frontend dependencies
npm install

# 3. Start the desktop app in development mode
npm run tauri dev
```

### Build for Production

```bash
# Type-check and build frontend assets
npm run build

# Build native desktop bundle
npm run tauri build
```

### Run Backend Tests

```bash
cd src-tauri
cargo test
```

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Zustand, `react-window`, Framer Motion, Lucide Icons
- **Backend**: Rust, Tauri v2, `mimalloc`, `walkdir`, `rayon`, `notify`, `image`, `webp`, `blake3`, `lru`, `trash`

## Project Structure

```text
Lens/
├── src/                        # React + TypeScript frontend
│   ├── components/
│   │   ├── managers/           # Initialization & thumbnail preload managers
│   │   ├── modals/             # Delete confirmation & settings modals
│   │   ├── panel/              # FolderTree, BottomBar, SettingsPanel
│   │   └── views/              # WelcomeScreen, GridView, LoupeView, FilterBar
│   ├── store/                  # Zustand stores (library, UI, loupe, settings, process)
│   └── utils/                  # Tauri invoke names & themes
└── src-tauri/                  # Rust + Tauri v2 backend
    └── src/
        ├── exif_extractor/     # Image dimension & EXIF metadata extraction
        ├── file_scanner/       # Parallel directory scanning & RAW+JPEG pairing
        ├── file_watcher/       # Filesystem change watcher
        ├── models/             # FileEntry & FolderNode models
        ├── state/              # In-memory folder catalog state
        ├── thumbnail/          # Worker pipeline & disk cache
        ├── app_settings.rs     # Persistent user settings
        ├── formats.rs          # Supported RAW & standard image formats
        └── lib.rs              # Tauri commands & application entry point
```

## Roadmap

- [x] Parallel local folder scanning & in-memory catalog
- [x] RAW + JPEG automatic pairing
- [x] Multi-threaded WebP thumbnail generation with memory + disk caching
- [x] Virtualized Grid View & Loupe View
- [x] Settings panel & persistent preferences
- [ ] Full EXIF metadata & embedded RAW preview extraction
- [ ] Loupe view zoom, pan, and histogram overlay
- [ ] Photo rating, flagging, and color labels (with XMP sidecar support)
- [ ] Batch rename and export workflows

## Contributing

Contributions, bug reports, and feature suggestions are welcome!

1. Fork the repository and create a feature branch (`git checkout -b feat/your-feature`).
2. Follow [Conventional Commits](https://www.conventionalcommits.org/) for commit messages (e.g., `feat(ui): ...`, `fix(scanner): ...`).
3. Ensure `npm run build`, `cargo test`, and `cargo clippy` pass before opening a Pull Request.

## Acknowledgments

- Inspired by [RapidRAW](https://github.com/CyberTimon/RapidRAW) for parts of its UI layout and format/settings architecture.
- Built with [Tauri](https://v2.tauri.app/).

## License

This project is licensed under the [MIT License](./LICENSE).
