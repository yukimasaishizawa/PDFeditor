# SmartMediaConverter

SmartMediaConverter is a polished, static HTML/CSS/JavaScript file converter. It is designed for private workflows: selected files stay in the browser and are never sent to an application server.

## What is included

- Responsive drag-and-drop and file-picker workspace
- Batch selection with an output format menu for every file
- Conversion progress with a completion state and individual downloads
- PDF pages to JPG, JPEG, or PNG
- JPG, JPEG, PNG, HEIC, and HEIF to PDF or common image formats
- DOCX/PPTX text extraction to PDF or TXT
- XLSX/XLS spreadsheet parsing to CSV, TXT, or PDF
- TXT and Markdown to PDF or TXT
- Optional browser-side audio normalization and limiting controls
- Collision-safe output names for repeated base names
- No build step, package manager, account, or upload API

## Project files

```text
repo_root/
├── index.html               # Accessible page structure and converter UI
├── index.js                 # File handling, browser conversions, and downloads
├── style.css                # Visual system and responsive layout
├── manifest.webmanifest     # Installable web app metadata
└── readme.md                # This guide
```

## Run locally

No installation is required. Open `index.html` directly in a modern browser, or serve the folder for more consistent browser API behavior:

```bash
cd repo_root
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## How to use

1. Drop one or more files into the workspace, or choose **browse from your device**.
2. Review the queue and select an output format beside each supported file.
3. Choose **Convert selected files**.
4. Download completed files individually, or choose **Convert more** to start again.

## Browser and privacy notes

The app does not contain an upload endpoint. Image conversions use canvas, PDF rendering uses PDF.js, Office extraction uses Mammoth/JSZip, and spreadsheet parsing uses SheetJS. Those helper libraries are loaded from public CDNs only when a relevant conversion is requested. The source file bytes remain in the browser.

Some conversions therefore need an internet connection the first time their helper library is loaded. Legacy `.doc` and `.ppt` files are recognized, but their older binary layouts are not fully parsed by this lightweight browser build. Unsupported combinations are reported rather than silently producing mislabeled output.

## File naming

The original base name is kept while the selected extension is applied. When multiple files would produce the same name, a numeric suffix is added, for example `report-2.pdf`. Multi-page PDF image output also receives `-page-1`, `-page-2`, and so on.

## Future improvements

Potential follow-up work includes ZIP download for batches, fully offline bundling of helper libraries, multi-page PDF authoring, and independent per-file error recovery during a batch.
