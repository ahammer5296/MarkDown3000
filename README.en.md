# MarkDown3000

**A free Windows Markdown editor with live side-by-side preview.**

MarkDown3000 is an independent, non-commercial open-source application for writing Markdown and working with multiple documents.

[Download the latest release](https://github.com/ahammer5296/MarkDown3000/releases/latest) · [Report an issue](https://github.com/ahammer5296/MarkDown3000/issues) · [Русский](README.md)

## Screenshots

Editor and live preview:

![Markdown editor and live preview](docs/screenshots/split-view.jpg)

Editor settings:

![Editor settings](docs/screenshots/settings.jpg)

The screenshots use a demonstration document created for this page.

## Features

- Editor and live preview with adjustable pane width and optional scroll synchronization.
- Markdown and GitHub Flavored Markdown, syntax highlighting, KaTeX math and Mermaid diagrams.
- Formatting toolbar, keyboard shortcuts, tabs and multiple windows.
- Session and unsaved-document recovery, document search, themes and typography settings.
- Export to HTML and printing to PDF.

## Installation

Download the Windows x64 installer or portable ZIP from [Releases](https://github.com/ahammer5296/MarkDown3000/releases/latest). The portable ZIP contains the EXE and its documentation and license notices. Windows 10 or 11 and Microsoft Edge WebView2 Runtime are required. Session data and settings are stored in the user profile.

## Build

Install Node.js, Rust and the [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/), then run `npm install` and `npm run tauri dev`. Run `./build-release.ps1` to build the installer and portable package in the sibling `release` directory.

## Origins and license

MarkDown3000 is based on [Markpad](https://github.com/sftwrdotdev/Markpad), created by Alec Ames and contributors. Its interface is inspired by [MacDown 3000](https://github.com/schuyler/macdown3000), maintained by Schuyler Erle and contributors. Thank you to both projects. MarkDown3000 is independent and is not affiliated with or endorsed by either project.

Markpad-derived code is distributed under the [BSD 3-Clause License](LICENSE), Copyright (c) 2023 Alec Ames. See [CREDITS.md](CREDITS.md); third-party components may have their own license requirements.
