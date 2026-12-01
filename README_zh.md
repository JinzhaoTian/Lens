<div align="center">

# Lens

**基于 Tauri v2、Rust 与 React 构建的高性能本地照片管理与浏览桌面应用。**

[![CI](https://github.com/JinzhaoTian/Lens/actions/workflows/ci.yml/badge.svg)](https://github.com/JinzhaoTian/Lens/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/JinzhaoTian/Lens?include_prereleases&color=blue)](https://github.com/JinzhaoTian/Lens/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)](https://v2.tauri.app/)
[![Rust](https://img.shields.io/badge/Rust-2021-orange?logo=rust&logoColor=white)](https://www.rust-lang.org/)

[English](./README.md) | 简体中文

</div>

---

> **项目状态**：Lens 目前处于早期开发阶段（`v0.1.0`），界面与功能仍在持续迭代中。

## 简介

**Lens** 是一款轻量、快速的本地优先（Local-First）照片管理与看图应用。它无需配置外部数据库，直接基于内存索引本地照片目录，利用 Rust 多线程后台生成 WebP 缩略图并配合双层缓存，在前端通过虚拟化网格流畅浏览海量照片。

<!--
截图准备好后可取消注释并替换为实际图片路径：
![Lens 主界面](./docs/screenshots/library.png)
-->

## 核心特性

- **高性能内存图库**：通过 `walkdir` + `rayon` 并行扫描目录，纯内存状态管理，零外部数据库依赖，并结合 `notify` 实时监听文件变更。
- **多格式支持与 RAW+JPEG 配对**：支持常见图片格式（`JPG`、`PNG`、`WebP`、`HEIC`、`AVIF`、`TIFF`、`GIF`、`BMP`）及主流相机 RAW 格式（`CR2`、`CR3`、`NEF`、`ARW`、`DNG`、`RAF`、`ORF`、`RW2` 等），自动配对同名 RAW+JPEG 文件。
- **双层缩略图缓存管线**：Rust 多线程工作队列异步生成 WebP 缩略图，结合内存 LRU 缓存与基于 `blake3` 哈希的本地磁盘缓存。
- **流畅浏览视图**：
  - **网格视图（Grid View）**：基于 `react-window` 的虚拟化网格，支持可见区域预加载与多选操作。
  - **单图看图（Loupe View）**：沉浸式大图查看，支持键盘快速切换及底部拍摄参数栏展示。
- **筛选、排序与即时搜索**：支持按文件类型（全部 / RAW / JPEG）筛选、按拍摄时间 / 文件名 / 文件大小排序，以及按文件名、相机型号、镜头型号搜索。
- **安全的文件与目录管理**：支持侧边栏多根目录树浏览、文件夹增删改移动、文件重命名，所有删除操作默认移至系统回收站。
- **可配置性能选项**：支持自定义主题、缩略图分辨率、工作线程数与内存缓存大小。

## 安装使用

每次发布新版本标签时，GitHub Actions 会自动构建 **macOS**、**Windows** 和 **Linux** 安装包并上传至 [GitHub Releases](https://github.com/JinzhaoTian/Lens/releases) 页面，可直接下载体验。

## 快捷键

| 快捷键 | 场景 | 功能 |
| :--- | :--- | :--- |
| `Ctrl/Cmd + O` | 全局 | 打开 / 添加照片文件夹 |
| `Ctrl/Cmd + ,` | 全局 | 打开设置面板 |
| `G` | 全局 / 看图 | 切换到网格（图库）视图 |
| `E` | 网格视图 | 在看图模式中打开当前照片 |
| `Esc` | 看图模式 | 返回网格视图 |
| `←` / `→` | 看图模式 | 切换上一张 / 下一张照片 |
| `Ctrl/Cmd + A` | 网格视图 | 全选当前目录照片 |
| `Delete` | 网格视图 | 将选中照片移至系统回收站 |

## 本地开发

### 环境要求

- **Node.js** `>= 20` 及 **npm**
- **Rust**（推荐使用 [rustup](https://rustup.rs/) 安装 stable 工具链）
- **Tauri v2 系统依赖**：请参考 [Tauri 官方前置依赖文档](https://v2.tauri.app/start/prerequisites/)

### 启动开发环境

```bash
# 1. 克隆仓库
git clone https://github.com/JinzhaoTian/Lens.git
cd Lens

# 2. 安装前端依赖
npm install

# 3. 启动桌面应用开发模式
npm run tauri dev
```

### 生产构建

```bash
# 前端类型检查与构建
npm run build

# 打包原生桌面安装包
npm run tauri build
```

### 运行 Rust 测试

```bash
cd src-tauri
cargo test
```

## 技术栈

- **前端**：React 19、TypeScript、Vite、Tailwind CSS v4、Zustand、`react-window`、Framer Motion、Lucide Icons
- **后端**：Rust、Tauri v2、`mimalloc`、`walkdir`、`rayon`、`notify`、`image`、`webp`、`blake3`、`lru`、`trash`

## 开发路线图（Roadmap）

- [x] 本地目录并行扫描与纯内存图库状态管理
- [x] RAW + JPEG 自动同名配对
- [x] 多线程 WebP 缩略图生成与内存/磁盘双层缓存
- [x] 虚拟化网格视图与单图看图视图
- [x] 设置面板与配置持久化
- [ ] 完整 EXIF 元数据与 RAW 内嵌预览图提取
- [ ] 看图模式缩放、拖拽与直方图叠加
- [ ] 照片星级评分、旗标与颜色标签（支持 XMP Sidecar）
- [ ] 批量重命名与导出工作流

## 参与贡献

欢迎提交 Issue 反馈问题、提出功能建议或直接发起 Pull Request！

1. Fork 本仓库并创建功能分支（`git checkout -b feat/your-feature`）。
2. 提交信息请遵循 [Conventional Commits](https://www.conventionalcommits.org/) 规范（例如 `feat(ui): ...`、`fix(scanner): ...`）。
3. 提交 PR 前请确保 `npm run build`、`cargo test` 与 `cargo clippy` 通过。

## 致谢

- 部分 UI 布局与格式/设置模块设计受到 [RapidRAW](https://github.com/CyberTimon/RapidRAW) 启发。
- 基于 [Tauri](https://v2.tauri.app/) 构建。

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。
