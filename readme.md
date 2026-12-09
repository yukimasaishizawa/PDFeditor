# PDFeditor

PDFeditor is a local-first browser tool for common PDF and image tasks. Files are selected and processed in the browser, so the interface does not upload them to a server.

## Features

- Drag-and-drop or button-based multi-file upload.
- PDF and image intake for PNG, JPG, JPEG, WebP, and HEIC file names.
- Four modes: Split PDF, Merge PDF, Convert to image, and Convert to PDF.
- File queue with file type, size, removal, and order controls.
- Mode-specific settings for split points, image format, and PDF page size.
- Idle, processing, completed, and error states with a progress bar.
- Download naming based on the selected operation.
- Responsive layout for desktop and narrow screens.
- Image-to-PDF generation with no external processing service.

## Run locally

Open `index.html` directly in a modern browser, or serve the folder with any static file server:

```bash
cd repo_root
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## File naming

Generated files use operation names that are predictable and safe for download:

- `pdfeditor-images.pdf` for image-to-PDF output.
- `pdfeditor-merged.pdf` for merge output.
- `pdfeditor-split.pdf` for split output.
- Image output keeps the original base name and applies the selected extension.

If a browser or operating system detects a duplicate download name, it adds its normal numeric suffix.

## Project files

- `index.html` contains the page structure and accessible controls.
- `style.css` contains the visual system and responsive rules.
- `index.js` contains upload handling, queue interactions, settings, progress, downloads, and image-to-PDF generation.
- `../prd.md` contains the original product requirements.
- `../log.md` records implementation work for this project.

## Browser notes

The image-to-PDF flow creates a PDF directly in the browser. The current static implementation keeps the PDF split and merge flows local and exposes the selected PDF as the downloadable output while the full page-level PDF engine is being added. A production release should vendor a PDF parsing library locally rather than load one from a CDN, preserving the offline requirement.
