# MarkDown3000

MarkDown3000 is an independent, non-commercial open-source Markdown editor for Windows, with a side-by-side editor and live preview.

It supports Markdown and GitHub Flavored Markdown, syntax highlighting, math, diagrams, tabs, multiple windows, session recovery, and export to HTML or PDF.

## Downloads

Windows x64 installer and portable builds, when published, are available from the [MarkDown3000 releases](https://github.com/ahammer5296/MarkDown3000/releases) page. Windows 10 or 11 and Microsoft Edge WebView2 Runtime are required.

## Origins and acknowledgements

MarkDown3000 is based on the source code of [Markpad](https://github.com/sftwrdotdev/Markpad), created by Alec Ames and its contributors. Its interface is inspired by [MacDown 3000](https://github.com/schuyler/macdown3000), maintained by Schuyler Erle and its contributors. Thank you to the authors and contributors of both projects.

MarkDown3000 is an independent project and is not affiliated with or endorsed by the maintainers of Markpad or MacDown 3000. Markpad is the code base; MacDown 3000 is an interface inspiration.

## License

The Markpad-derived code is distributed under the [BSD 3-Clause License](LICENSE). Copyright (c) 2023 Alec Ames. The license and its notices must accompany source and binary distributions. See [CREDITS.md](CREDITS.md) for acknowledgements; third-party components have their own licenses.

## Build from source

Install Node.js, Rust, and the Windows prerequisites for Tauri, then run:

```powershell
npm install
npm run tauri dev
```

To build the Windows installer and portable package, run `./build-release.ps1` from the project directory. The script places the results in the sibling `release` directory.

## Issues

Please report problems with MarkDown3000 in [this project's issue tracker](https://github.com/ahammer5296/MarkDown3000/issues). Issues concerning unmodified upstream software belong in the respective upstream project.
