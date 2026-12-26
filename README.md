# Web Tools Hub

무료 웹 도구를 한곳에 모은 정적 사이트입니다. 가입·설치 없이 브라우저에서 바로 사용하며, **새로운 무료 웹 도구가 매일 추가됩니다**.

A static hub of free, browser-based web tools — no sign-up, no install, and **new free web tools are added every day**.

登録・インストール不要でブラウザですぐ使える無料ウェブツールをまとめた静的サイトです。**新しい無料ウェブツールが毎日追加されます**。

## Live site

- KO: <https://tkdhkclzk.github.io/web-tools/>
- EN: <https://tkdhkclzk.github.io/web-tools/en/>
- JA: <https://tkdhkclzk.github.io/web-tools/ja/>

## Blog — 히나 인사이트 (3 languages · KO / EN / JA)

Daily market/stock analysis and free-tool posts, published as plain static HTML.

| Language | Blog home |
|----------|-----------|
| 한국어 (KO) | <https://tkdhkclzk.github.io/web-tools/blog/> |
| English (EN) | <https://tkdhkclzk.github.io/web-tools/blog/en/> |
| 日本語 (JA) | <https://tkdhkclzk.github.io/web-tools/blog/ja/> |

- **3 list pages** (`blog/index.html`, `blog/en/index.html`, `blog/ja/index.html`): language switch, hub / chart / tools nav, light/dark theme toggle, category filter (market analysis / free web tools), live search, chart thumbnails and date badges.
- **Post pages** at `blog/posts/{id}.html` (ko / en / ja), each with `title`, meta description, canonical, hreflang (`ko`, `en`, `ja`, `x-default` linking the same topic in the available languages) and Open Graph tags.
- **Shared assets**: `blog/styles.css`, `blog/app.js` (vanilla HTML/CSS/JS, no build tooling, no cookies, no tracking).

### Rebuilding the blog

Post sources live in `work/blog-queue/queue.json` (KO / EN / JA) plus `work/blog-queue/ko-only.json` (KO-only series). After editing or adding posts, rebuild everything in about a second:

```bash
python3 work/build_blog.py
```

The builder regenerates the 3 list pages, all post pages, `blog/styles.css`, `blog/app.js` and the blog entries in `sitemap.xml`, then runs privacy, internal-link, SEO and zh-leftover checks (exits non-zero on failure). It never sends e-mail.

## Tools

| # | Tool | KO | EN | JA |
|---|------|----|----|----|
| 1 | Dividend ETF · Loan Interest Cash Flow Calculator | [열기](https://tkdhkclzk.github.io/dividend-loan-calculator/) | [Open](https://tkdhkclzk.github.io/dividend-loan-calculator/en/) | [開く](https://tkdhkclzk.github.io/dividend-loan-calculator/ja/) |
| 2 | Stock Dividend Calculator (종목별 예상 배당금 계산기) | [열기](https://tkdhkclzk.github.io/web-tools/stock-dividend-calculator/) | [Open](https://tkdhkclzk.github.io/web-tools/stock-dividend-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/stock-dividend-calculator/ja/) |
| 3 | Compound Growth Calculator (복리 · 적립식 투자 시뮬레이터) | [열기](https://tkdhkclzk.github.io/web-tools/compound-growth-calculator/) | [Open](https://tkdhkclzk.github.io/web-tools/compound-growth-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/compound-growth-calculator/ja/) |
| 4 | Loan Interest Calculator (대출이자 계산기 — 원리금균등·원금균등·만기일시 비교) | [열기](https://tkdhkclzk.github.io/web-tools/loan-interest-calculator/) | [Open](https://tkdhkclzk.github.io/web-tools/loan-interest-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/loan-interest-calculator/ja/) |
| 5 | Interactive Market Chart — 1D/1W/1M/1Y/5Y/ALL (일·주·월·년 인터랙티브 시세 차트) | [열기](https://tkdhkclzk.github.io/web-tools/market-chart/) | [Open](https://tkdhkclzk.github.io/web-tools/market-chart/en/) | [開く](https://tkdhkclzk.github.io/web-tools/market-chart/ja/) |
| 6 | Stock Average Down & Break-Even Calculator (주식 물타기·평단가 계산기 — 분할 매수 평단가·손익분기점) | [열기](https://tkdhkclzk.github.io/web-tools/stock-average-calculator/) | [Open](https://tkdhkclzk.github.io/web-tools/stock-average-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/stock-average-calculator/ja/) |
| 7 | DSR & Mortgage Affordability Calculator (DSR·주택담보대출 한도 계산기 — 스트레스 DSR 반영) | [열기](https://tkdhkclzk.github.io/web-tools/dsr-mortgage-calculator/) | [Open](https://tkdhkclzk.github.io/web-tools/dsr-mortgage-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/dsr-mortgage-calculator/ja/) |
| 8 | US Stock Capital Gains Tax Calculator (미국주식 양도소득세 계산기 — 250만 원 공제·22%·손익통산) | [열기](https://tkdhkclzk.github.io/web-tools/us-stock-tax-calculator/) | [Open](https://tkdhkclzk.github.io/web-tools/us-stock-tax-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/us-stock-tax-calculator/ja/) |
| 9 | ISA · Pension · IRP Tax Savings Calculator (ISA·연금저축·IRP 절세 계산기 — 세액공제 900만·ISA 비과세·만기 전환) | [열기](https://tkdhkclzk.github.io/web-tools/isa-pension-tax-calculator/) | [Open](https://tkdhkclzk.github.io/web-tools/isa-pension-tax-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/isa-pension-tax-calculator/ja/) |
| 10 | CBM · Container Load &amp; Landed Cost Calculator (CBM·컨테이너 적재 & 수입 착지도 원가 계산기 — 관세·부가세·DDP 원가) | [열기](https://tkdhkclzk.github.io/web-tools/cbm-landed-cost-calculator/) | [Open](https://tkdhkclzk.github.io/web-tools/cbm-landed-cost-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/cbm-landed-cost-calculator/ja/) |
| 11 | Year-End Tax Refund Calculator (연말정산 계산기 — 2026년 귀속(2027년 신고) 예상 환급액·카드 소득공제 황금비율) | [열기](https://tkdhkclzk.github.io/web-tools/year-end-tax-calculator/) | [Open](https://tkdhkclzk.github.io/web-tools/year-end-tax-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/year-end-tax-calculator/ja/) |
| 12 | PDF Merge, Rotate, Delete & Compress (PDF 합치기·회전·삭제·용량 줄이기 — 서버 전송 없음) | [열기](https://tkdhkclzk.github.io/web-tools/pdf-merge-compress/) | [Open](https://tkdhkclzk.github.io/web-tools/pdf-merge-compress/en/) | [開く](https://tkdhkclzk.github.io/web-tools/pdf-merge-compress/ja/) |
| 13 | Image Compressor, Resizer & WebP Converter (이미지 압축·리사이즈·WebP 변환 — 실시간 절감률) | [열기](https://tkdhkclzk.github.io/web-tools/image-compressor/) | [Open](https://tkdhkclzk.github.io/web-tools/image-compressor/en/) | [開く](https://tkdhkclzk.github.io/web-tools/image-compressor/ja/) |
| 14 | Free QR Code Generator (무료 QR 코드 생성기 — URL·텍스트·Wi-Fi·연락처 → PNG·SVG) | [열기](https://tkdhkclzk.github.io/web-tools/qr-code-generator/) | [Open](https://tkdhkclzk.github.io/web-tools/qr-code-generator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/qr-code-generator/ja/) |

New tools are added daily under `/{tool-slug}/` (with `/en/` and `/ja/` variants when available).

## Toolkit library — `/toolkits/` (KO · EN · JA)

B2B toolkit landing pages (3 languages) that link only to our own Gumroad products — no external affiliate links:

- KO: <https://tkdhkclzk.github.io/web-tools/toolkits/> · EN: <https://tkdhkclzk.github.io/web-tools/toolkits/en/> · JA: <https://tkdhkclzk.github.io/web-tools/toolkits/ja/>
- Products: Free Import-Export Document Cross-Check Checklist (`$0+`), The Import-Export Document Control Handbook 2026 Edition (`$19 / $49`), 2026 All-in-One Budget, Net Worth & Dividend Tracker (`$19 / $29`).
- The 3 hubs carry a `#toolkits` section (3 cards + nav/footer anchors); the CBM landed-cost calculator and the stock dividend / compound growth calculators carry one compact banner each (`utm_source=webtools`).

## Required pages — About · Privacy · Contact · Disclaimer (3 languages)

AdSense-required static pages: `about/`, `privacy/`, `contact/`, `disclaimer/` — each in KO (`/<page>/`), EN (`/<page>/en/`) and JA (`/<page>/ja/`), linked from the footer of the hub, every tool and the blog list pages; contact/partnership inquiries go through public GitHub Issues (<https://github.com/tkdhkclzk/web-tools/issues>).

## Structure

```
index.html      Korean landing page (/)
en/index.html   English landing page (/en/)
ja/index.html   Japanese landing page (/ja/)
about/          About page (KO + en/, ja/)
privacy/        Privacy Policy page (KO + en/, ja/)
contact/        Contact page (KO + en/, ja/)
disclaimer/     Disclaimer page (KO + en/, ja/)
blog/           Blog home (KO) + en/, ja/ list pages
blog/posts/     Static post pages (/blog/posts/{id}.html)
blog/styles.css Blog stylesheet (light/dark)
blog/app.js     Blog theme toggle + category filter + live search
styles.css      Shared stylesheet (responsive, light/dark)
sitemap.xml     Sitemap with hreflang alternates
robots.txt      Crawler rules
```

### Adding a new tool

1. Publish the tool in its own folder at `/{tool-slug}/` (localized pages under `/{tool-slug}/en/`, `/ja/`).
2. Add a card linking to it in `index.html`, `en/index.html` and `ja/index.html`.
3. Add the new URLs to `sitemap.xml` (with hreflang alternates for `ko`, `en`, `ja`, `x-default`) and update `lastmod`.

### Loan Interest Calculator files

```
loan-interest-calculator/
  index.html      Korean page
  en/index.html   English page
  ja/index.html   Japanese page
  app.js          Shared calculator logic + i18n strings (vanilla JS, no build)
  styles.css      Page styles (shared design tokens)
```

### Stock Average Calculator files

```
stock-average-calculator/
  index.html      Korean page
  en/index.html   English page
  ja/index.html   Japanese page
  app.js          Shared calculator logic + i18n strings (vanilla JS, no build)
  styles.css      Page styles (shared design tokens)
```

Features: split-buy average price for up to 20 purchases (fractional shares), fee/tax-aware break-even price (BEP), unrealized P/L and return at the current price, target-average solver (shares and amount needed), KRW/USD/JPY/CNY currency switch, localStorage autosave, copy result and shareable query-string links.

### DSR & Mortgage Affordability Calculator files

```
dsr-mortgage-calculator/
  index.html      Korean page
  en/index.html   English page
  ja/index.html   Japanese page
  app.js          Shared calculator logic + i18n strings (vanilla JS, no build)
  styles.css      Page styles (shared design tokens)
```

Features (KO / EN / JA): stress DSR buffer presets (수도권 1.2%p · 지방 0.75%p · 일반 1.5%p · custom), DSR limit presets (bank 40% / non-bank 50%, EN DTI 36% / 43% QM, JA 30% / 35% / 40%), existing debt rows, maximum loan with and without the stress buffer, monthly payment and total interest at the actual rate, DSR usage gauge, income-by-rate comparison table (±1,000만 원 / ±0.5%p), localStorage autosave, copy result and shareable query-string links.

### US Stock Capital Gains Tax Calculator files

```
us-stock-tax-calculator/
  index.html      Korean page
  en/index.html   English page
  ja/index.html   Japanese page
  app.js          Shared calculator logic + i18n strings (vanilla JS, no build)
  styles.css      Page styles (shared design tokens)
```

Features (KO / EN / JA): up to 20 trade rows (ticker, cost basis/proceeds or price x shares, fees, optional per-trade buy/sell FX), gain/loss netting, KO 22% (national 20% + local 2%) with editable 2,500,000 KRW annual deduction and May filing guide, EN short-term ordinary bracket vs long-term 0/15/20% with state rate and optional 3.8% NIIT, JA 20.315% (income 15% + reconstruction 0.315% + resident 5%) with NISA comparison, tax-loss harvesting simulator, comparison cards and a gain-level table, localStorage autosave, copy result and shareable query-string links.

### ISA · Pension · IRP Tax Savings Calculator files

```
isa-pension-tax-calculator/
  index.html      Korean page
  en/index.html   English page
  ja/index.html   Japanese page
  app.js          Shared calculator logic (vanilla JS, no build)
  styles.css      Page styles (shared design tokens)
```

Features (KO / EN / JA): KO — pension savings (연금저축, 6M KRW cap) + IRP (9M combined cap) tax credit at 16.5% / 13.2% by gross salary threshold (55M KRW, incl. local income tax), brokerage ISA (20M/yr · 100M total cap, 2M general / 4M seomin tax-free, 9.9% separate taxation vs 15.4% taxable account), ISA maturity rollover to a pension account (10% of the rolled amount, capped at 3M KRW in extra credit), usage gauges, scenario comparison cards and a credit-by-contribution table; EN — Traditional 401(k)/IRA (pre-tax) vs Roth IRA/401(k) vs taxable brokerage on the same take-home pay with 2026 limits ($24,500 401(k) + $7,500 IRA), 2026 single-filer bracket gross-up, retirement tax rate, 0/15/20% long-term gains and dividend drag; JA — iDeCo monthly contribution (2026-12 limits: 62,000 yen employee / 75,000 yen self-employed) with income-tax deduction + tax-free growth vs 新NISA (3.6M/yr · 18M lifetime cap, tax-free) vs 特定口座 20.315%. localStorage autosave, copy result, shareable query-string links, dark mode, 360px+ responsive, FAQPage + BreadcrumbList JSON-LD.

### CBM · Container Load & Landed Cost Calculator files

```
cbm-landed-cost-calculator/
  index.html      Korean page
  en/index.html   English page
  ja/index.html   Japanese page
  app.js          Shared calculator logic (vanilla JS, no build)
  styles.css      Page styles (shared design tokens)
```

Features (KO / EN / JA): up to 15 carton rows (L × W × H in cm or in, cartons, weight per carton in kg or lb, units per carton) with automatic unit conversion, total CBM, 20ft (33.2 m³) / 40ft (67.7 m³) / 40ft HC (76.4 m³) container fill and containers needed, air volumetric weight (÷6,000) vs actual weight → chargeable weight, LCL W/M freight ton; import landed cost EXW/FOB → CIF → DDP (goods value, FX rate, freight by fixed amount / FCL / LCL / air, insurance 110% × rate, duty base CIF or goods, duty %, VAT/GST % with recoverable input-tax toggle, terminal / brokerage / trucking / bank fees), total landed cost, cash out, recoverable VAT, landed cost per unit, selling price → gross margin, markup and the price for a target margin; container / LCL / air comparison cards, step-by-step cost ladder table, duty-rate sensitivity table, Incoterms 2020 comparison, worked examples, checklist, FAQPage + BreadcrumbList JSON-LD, localStorage autosave, copy result, shareable query-string links, dark mode, 360px+ responsive.

### Year-End Tax Refund Calculator files

```
year-end-tax-calculator/
  index.html      Korean page (2026 tax year, filed 2027)
  en/index.html   English page (expat / global guide)
  ja/index.html   Japanese page
  app.js          Shared calculator logic + TAX_YEARS config (vanilla JS, no build)
  styles.css      Page styles (shared design tokens)
```

Features (KO / EN / JA only — no zh page): Korea year-end tax settlement (연말정산). **Evergreen:** all tax-year constants live in one `TAX_YEARS = { "2026": {...} }` block in `app.js` (card threshold 25%, rates 15/30/40%, base & extra limits by salary and children, pension savings + IRP ₩9M cap at 16.5%/13.2%, rent 17%/15% with ₩10M cap and ₩80M salary limit, medical 3% floor with ₩7M general cap, education caps, donation split, child/birth/marriage credits, 2026 brackets, work-income deduction, social insurance rates for the marginal-rate estimate); the URL slug and the year-less localStorage key stay the same, so adding a new year is one config block plus a label. UI shows the active year ("2026년 귀속 · 2027년 신고 기준") and reveals a year selector automatically when a second year is added. Results: estimated tax saved / refund with local income tax, 8 stat tiles, gauges, notices, 4 scenario compare cards (current / optimised card mix / pension ₩9M / both), a pure-SVG card golden-ratio bar chart, salary-band table, worked examples, 2026 changes, 2027 outlook, checklist, mistakes, official sources, FAQPage + WebApplication + BreadcrumbList JSON-LD, localStorage autosave, copy result, shareable query-string links, dark mode, 360px+ responsive.

### Free utility tools — PDF Merge & Compress · Image Compressor · QR Code Generator

```
vendor/                      Self-hosted libraries (no external CDN)
  pdf-lib.min.js             pdf-lib 1.17.1 (MIT) — PDF merge / rotate / delete / save
  pdfjs/pdf.min.js           pdf.js 3.11.174 legacy (Apache-2.0) — lazy-loaded page thumbnails only
  pdfjs/pdf.worker.min.js    pdf.js worker
  qrcode-generator.js        qrcode-generator 1.4.4 (MIT) — QR module matrix
pdf-merge-compress/          index.html (KO) · en/index.html · ja/index.html · app.js · styles.css
image-compressor/            index.html (KO) · en/index.html · ja/index.html · app.js · styles.css
qr-code-generator/           index.html (KO) · en/index.html · ja/index.html · app.js · styles.css
```

Features (KO / EN / JA only — no zh page). Every file is processed in the browser; nothing is uploaded.

- **PDF Merge · Rotate · Delete · Compress** (`pdf-merge-compress/`): drag-and-drop several PDFs, reorder files (↑↓), rotate pages 90° left/right, delete and restore pages, live page-count summary; optional **lossless repack** (object streams) and **embedded JPEG recompression** (quality 30–95%, max longest side 2000/1600/1200/800px — only DCTDecode RGB/Gray images without masks, replaced only when ≥3% smaller); shows original total, output size and saving %; page thumbnails via lazily-loaded pdf.js; password-protected PDFs are rejected with a clear message; no watermark. Output `*-merged.pdf`.
- **Image Compressor · Resize · Convert** (`image-compressor/`): pure Canvas API (`createImageBitmap` with EXIF orientation → `canvas.toBlob`); output keep-original / JPG / WebP / PNG, quality slider 10–100%, max longest side 2560/1920/1280/800/400px; per-file before → after size with a saving badge, totals summary, "keep the original if smaller" option, download one or all; EXIF (GPS) stripped on re-encode; WebP option is disabled when the browser cannot save WebP; HEIC only where the browser decodes it.
- **Free QR Code Generator** (`qr-code-generator/`): URL, text, Wi-Fi (`WIFI:T:WPA;S:…;P:…;;` with escaping), contact (vCard 3.0) → permanent static QR; error correction L/M/Q/H, PNG size 256–2048px, quiet-zone margin 0–8, foreground/background colours, transparent background; live Canvas preview and payload box; low-contrast / inverted warning; downloads PNG and SVG (single merged path, `shape-rendering="crispEdges"`); UTF-8 encoding; "content too long" handling.

Each page carries WebApplication + FAQPage + BreadcrumbList JSON-LD, canonical, hreflang (ko/en/ja/x-default), OG image, AdSense (pub-4468813451237270) and GA4 once, and links to About/Privacy/Contact/Disclaimer.

## License

MIT — see [LICENSE](LICENSE).
