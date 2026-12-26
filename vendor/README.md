# Vendor libraries (self-hosted, no external CDN)

These files are served from this repository so the browser tools work offline from any CDN
and never need a third-party script host. Each file is unmodified from the upstream release.

| File | Library | Version | License | Used by |
|------|---------|---------|---------|---------|
| `pdf-lib.min.js` | pdf-lib | 1.17.1 | MIT | `pdf-merge-compress/` — merge, rotate, delete, save |
| `pdfjs/pdf.min.js` | pdf.js (Mozilla) | 3.11.174 (legacy build) | Apache-2.0 | `pdf-merge-compress/` — page thumbnails (lazy-loaded) |
| `pdfjs/pdf.worker.min.js` | pdf.js worker (Mozilla) | 3.11.174 (legacy build) | Apache-2.0 | `pdf-merge-compress/` — page thumbnails (lazy-loaded) |
| `qrcode-generator.js` | qrcode-generator (Kazuhiko Arase) | 1.4.4 | MIT | `qr-code-generator/` — QR module matrix |

- pdf-lib: https://github.com/Hopding/pdf-lib (MIT)
- pdf.js: https://github.com/mozilla/pdf.js (Apache License 2.0)
- qrcode-generator: https://github.com/kazuhikoarase/qrcode-generator (MIT)

The image compressor (`image-compressor/`) uses no vendor library at all — only the browser's
Canvas API (`createImageBitmap`, `canvas.toBlob`).

All file processing happens in the user's browser. No file is uploaded to a server.
