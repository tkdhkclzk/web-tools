# Web Tools Hub

무료 웹 도구를 한곳에 모은 정적 사이트입니다. 가입·설치 없이 브라우저에서 바로 사용하며, **새로운 무료 웹 도구가 매일 추가됩니다**.

A static hub of free, browser-based web tools — no sign-up, no install, and **new free web tools are added every day**.

登録・インストール不要でブラウザですぐ使える無料ウェブツールをまとめた静的サイトです。**新しい無料ウェブツールが毎日追加されます**。

无需注册、无需安装，在浏览器中直接使用的免费网页工具合集。**每天都会新增免费工具**。

## Live site

- KO: <https://tkdhkclzk.github.io/web-tools/>
- ZH-Hans: <https://tkdhkclzk.github.io/web-tools/zh/>
- EN: <https://tkdhkclzk.github.io/web-tools/en/>
- JA: <https://tkdhkclzk.github.io/web-tools/ja/>

## Blog — 히나 인사이트 (4 languages · 92 posts)

Daily market/stock analysis and free-tool posts, published as plain static HTML.

| Language | Blog home |
|----------|-----------|
| 한국어 (KO) | <https://tkdhkclzk.github.io/web-tools/blog/> |
| 简体中文 (ZH-Hans) | <https://tkdhkclzk.github.io/web-tools/blog/zh/> |
| English (EN) | <https://tkdhkclzk.github.io/web-tools/blog/en/> |
| 日本語 (JA) | <https://tkdhkclzk.github.io/web-tools/blog/ja/> |

- **4 list pages** (`blog/index.html`, `blog/zh/index.html`, `blog/en/index.html`, `blog/ja/index.html`): language switch, hub / chart / tools nav, light/dark theme toggle, category filter (market analysis / free web tools), live search, chart thumbnails and date badges.
- **92 post pages** at `blog/posts/{id}.html` (23 topics × ko/zh/en/ja), each with `title`, meta description, canonical, hreflang (`ko`, `zh-Hans`, `en`, `ja`, `x-default` linking the same topic in all 4 languages) and Open Graph tags.
- **Shared assets**: `blog/styles.css`, `blog/app.js` (vanilla HTML/CSS/JS, no build tooling, no cookies, no tracking).

### Rebuilding the blog

Post sources live in `work/blog-queue/queue.json` (23 topics × 4 languages). After editing or adding posts, rebuild everything in about a second:

```bash
python3 work/build_blog.py
```

The builder regenerates the 4 list pages, 92 post pages, `blog/styles.css`, `blog/app.js` and the blog entries in `sitemap.xml`, then runs privacy, internal-link and SEO checks (exits non-zero on failure). It never sends e-mail.

## Tools

| # | Tool | KO | ZH-Hans | EN | JA |
|---|------|----|---------|----|----|
| 1 | Dividend ETF · Loan Interest Cash Flow Calculator | [열기](https://tkdhkclzk.github.io/dividend-loan-calculator/) | [(EN)](https://tkdhkclzk.github.io/dividend-loan-calculator/en/) | [Open](https://tkdhkclzk.github.io/dividend-loan-calculator/en/) | [開く](https://tkdhkclzk.github.io/dividend-loan-calculator/ja/) |
| 2 | Stock Dividend Calculator (종목별 예상 배당금 계산기) | [열기](https://tkdhkclzk.github.io/web-tools/stock-dividend-calculator/) | [(EN)](https://tkdhkclzk.github.io/web-tools/stock-dividend-calculator/en/) | [Open](https://tkdhkclzk.github.io/web-tools/stock-dividend-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/stock-dividend-calculator/ja/) |
| 3 | Compound Growth Calculator (복리 · 적립식 투자 시뮬레이터) | [열기](https://tkdhkclzk.github.io/web-tools/compound-growth-calculator/) | [(EN)](https://tkdhkclzk.github.io/web-tools/compound-growth-calculator/en/) | [Open](https://tkdhkclzk.github.io/web-tools/compound-growth-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/compound-growth-calculator/ja/) |
| 4 | Loan Interest Calculator (대출이자 계산기 — 원리금균등·원금균등·만기일시 비교) | [열기](https://tkdhkclzk.github.io/web-tools/loan-interest-calculator/) | [打开](https://tkdhkclzk.github.io/web-tools/loan-interest-calculator/zh/) | [Open](https://tkdhkclzk.github.io/web-tools/loan-interest-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/loan-interest-calculator/ja/) |
| 5 | Interactive Market Chart — 1D/1W/1M/1Y/5Y/ALL (일·주·월·년 인터랙티브 시세 차트) | [열기](https://tkdhkclzk.github.io/web-tools/market-chart/) | [(EN)](https://tkdhkclzk.github.io/web-tools/market-chart/en/) | [Open](https://tkdhkclzk.github.io/web-tools/market-chart/en/) | [開く](https://tkdhkclzk.github.io/web-tools/market-chart/ja/) |
| 6 | Stock Average Down & Break-Even Calculator (주식 물타기·평단가 계산기 — 분할 매수 평단가·손익분기점) | [열기](https://tkdhkclzk.github.io/web-tools/stock-average-calculator/) | [打开](https://tkdhkclzk.github.io/web-tools/stock-average-calculator/zh/) | [Open](https://tkdhkclzk.github.io/web-tools/stock-average-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/stock-average-calculator/ja/) |
| 7 | DSR & Mortgage Affordability Calculator (DSR·주택담보대출 한도 계산기 — 스트레스 DSR 반영) | [열기](https://tkdhkclzk.github.io/web-tools/dsr-mortgage-calculator/) | — | [Open](https://tkdhkclzk.github.io/web-tools/dsr-mortgage-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/dsr-mortgage-calculator/ja/) |
| 8 | US Stock Capital Gains Tax Calculator (미국주식 양도소득세 계산기 — 250만 원 공제·22%·손익통산) | [열기](https://tkdhkclzk.github.io/web-tools/us-stock-tax-calculator/) | — | [Open](https://tkdhkclzk.github.io/web-tools/us-stock-tax-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/us-stock-tax-calculator/ja/) |
| 9 | ISA · Pension · IRP Tax Savings Calculator (ISA·연금저축·IRP 절세 계산기 — 세액공제 900만·ISA 비과세·만기 전환) | [열기](https://tkdhkclzk.github.io/web-tools/isa-pension-tax-calculator/) | — | [Open](https://tkdhkclzk.github.io/web-tools/isa-pension-tax-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/isa-pension-tax-calculator/ja/) |
| 10 | CBM · Container Load &amp; Landed Cost Calculator (CBM·컨테이너 적재 & 수입 착지도 원가 계산기 — 관세·부가세·DDP 원가) | [열기](https://tkdhkclzk.github.io/web-tools/cbm-landed-cost-calculator/) | — | [Open](https://tkdhkclzk.github.io/web-tools/cbm-landed-cost-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/cbm-landed-cost-calculator/ja/) |

New tools are added daily under `/{tool-slug}/` (with `/zh/`, `/en/` and `/ja/` variants when available).

## Toolkit library — `/toolkits/` (KO · EN · JA, no zh)

B2B toolkit landing pages (3 languages) that link only to our own Gumroad products — no external affiliate links:

- KO: <https://tkdhkclzk.github.io/web-tools/toolkits/> · EN: <https://tkdhkclzk.github.io/web-tools/toolkits/en/> · JA: <https://tkdhkclzk.github.io/web-tools/toolkits/ja/>
- Products: Free Import-Export Document Cross-Check Checklist (`$0+`), The Import-Export Document Control Handbook 2026 Edition (`$19 / $49`), 2026 All-in-One Budget, Net Worth & Dividend Tracker (`$19 / $29`).
- The 3 hubs carry a `#toolkits` section (3 cards + nav/footer anchors); the CBM landed-cost calculator and the stock dividend / compound growth calculators carry one compact banner each (`utm_source=webtools`).
- `toolkits/` is excluded from `zh/` on purpose (zh pages are frozen).

## Required pages — About · Privacy · Contact · Disclaimer (4 languages)

AdSense-required static pages: `about/`, `privacy/`, `contact/`, `disclaimer/` — each in KO (`/<page>/`), ZH (`/<page>/zh/`), EN (`/<page>/en/`) and JA (`/<page>/ja/`), linked from the footer of the hub, every tool and the blog list pages; contact/partnership inquiries go through public GitHub Issues (<https://github.com/tkdhkclzk/web-tools/issues>).

## Structure

```
index.html      Korean landing page (/)
zh/index.html   Simplified Chinese landing page (/zh/)
en/index.html   English landing page (/en/)
ja/index.html   Japanese landing page (/ja/)
about/          About page (KO + zh/, en/, ja/)
privacy/        Privacy Policy page (KO + zh/, en/, ja/)
contact/        Contact page (KO + zh/, en/, ja/)
disclaimer/     Disclaimer page (KO + zh/, en/, ja/)
blog/           Blog home (KO) + zh/, en/, ja/ list pages
blog/posts/     92 static post pages (/blog/posts/{id}.html)
blog/styles.css Blog stylesheet (light/dark)
blog/app.js     Blog theme toggle + category filter + live search
styles.css      Shared stylesheet (responsive, light/dark)
sitemap.xml     Sitemap with hreflang alternates
robots.txt      Crawler rules
```

### Adding a new tool

1. Publish the tool in its own folder at `/{tool-slug}/` (localized pages under `/{tool-slug}/zh/`, `/en/`, `/ja/`).
2. Add a card linking to it in `index.html`, `zh/index.html`, `en/index.html` and `ja/index.html`.
3. Add the new URLs to `sitemap.xml` (with hreflang alternates including `zh-Hans`) and update `lastmod`.

### Loan Interest Calculator files

```
loan-interest-calculator/
  index.html      Korean page
  zh/index.html   Simplified Chinese page
  en/index.html   English page
  ja/index.html   Japanese page
  app.js          Shared calculator logic + i18n strings (vanilla JS, no build)
  styles.css      Page styles (shared design tokens)
```

### Stock Average Calculator files

```
stock-average-calculator/
  index.html      Korean page
  zh/index.html   Simplified Chinese page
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

Features (KO / EN / JA only — no zh page): stress DSR buffer presets (수도권 1.2%p · 지방 0.75%p · 일반 1.5%p · custom), DSR limit presets (bank 40% / non-bank 50%, EN DTI 36% / 43% QM, JA 30% / 35% / 40%), existing debt rows, maximum loan with and without the stress buffer, monthly payment and total interest at the actual rate, DSR usage gauge, income-by-rate comparison table (±1,000만 원 / ±0.5%p), localStorage autosave, copy result and shareable query-string links.

### US Stock Capital Gains Tax Calculator files

```
us-stock-tax-calculator/
  index.html      Korean page
  en/index.html   English page
  ja/index.html   Japanese page
  app.js          Shared calculator logic + i18n strings (vanilla JS, no build)
  styles.css      Page styles (shared design tokens)
```

Features (KO / EN / JA only — no zh page): up to 20 trade rows (ticker, cost basis/proceeds or price x shares, fees, optional per-trade buy/sell FX), gain/loss netting, KO 22% (national 20% + local 2%) with editable 2,500,000 KRW annual deduction and May filing guide, EN short-term ordinary bracket vs long-term 0/15/20% with state rate and optional 3.8% NIIT, JA 20.315% (income 15% + reconstruction 0.315% + resident 5%) with NISA comparison, tax-loss harvesting simulator, comparison cards and a gain-level table, localStorage autosave, copy result and shareable query-string links.

### ISA · Pension · IRP Tax Savings Calculator files

```
isa-pension-tax-calculator/
  index.html      Korean page
  en/index.html   English page
  ja/index.html   Japanese page
  app.js          Shared calculator logic (vanilla JS, no build)
  styles.css      Page styles (shared design tokens)
```

Features (KO / EN / JA only — no zh page): KO — pension savings (연금저축, 6M KRW cap) + IRP (9M combined cap) tax credit at 16.5% / 13.2% by gross salary threshold (55M KRW, incl. local income tax), brokerage ISA (20M/yr · 100M total cap, 2M general / 4M seomin tax-free, 9.9% separate taxation vs 15.4% taxable account), ISA maturity rollover to a pension account (10% of the rolled amount, capped at 3M KRW in extra credit), usage gauges, scenario comparison cards and a credit-by-contribution table; EN — Traditional 401(k)/IRA (pre-tax) vs Roth IRA/401(k) vs taxable brokerage on the same take-home pay with 2026 limits ($24,500 401(k) + $7,500 IRA), 2026 single-filer bracket gross-up, retirement tax rate, 0/15/20% long-term gains and dividend drag; JA — iDeCo monthly contribution (2026-12 limits: 62,000 yen employee / 75,000 yen self-employed) with income-tax deduction + tax-free growth vs 新NISA (3.6M/yr · 18M lifetime cap, tax-free) vs 特定口座 20.315%. localStorage autosave, copy result, shareable query-string links, dark mode, 360px+ responsive, FAQPage + BreadcrumbList JSON-LD.

### CBM · Container Load & Landed Cost Calculator files

```
cbm-landed-cost-calculator/
  index.html      Korean page
  en/index.html   English page
  ja/index.html   Japanese page
  app.js          Shared calculator logic (vanilla JS, no build)
  styles.css      Page styles (shared design tokens)
```

Features (KO / EN / JA only — no zh page): up to 15 carton rows (L × W × H in cm or in, cartons, weight per carton in kg or lb, units per carton) with automatic unit conversion, total CBM, 20ft (33.2 m³) / 40ft (67.7 m³) / 40ft HC (76.4 m³) container fill and containers needed, air volumetric weight (÷6,000) vs actual weight → chargeable weight, LCL W/M freight ton; import landed cost EXW/FOB → CIF → DDP (goods value, FX rate, freight by fixed amount / FCL / LCL / air, insurance 110% × rate, duty base CIF or goods, duty %, VAT/GST % with recoverable input-tax toggle, terminal / brokerage / trucking / bank fees), total landed cost, cash out, recoverable VAT, landed cost per unit, selling price → gross margin, markup and the price for a target margin; container / LCL / air comparison cards, step-by-step cost ladder table, duty-rate sensitivity table, Incoterms 2020 comparison, worked examples, checklist, FAQPage + BreadcrumbList JSON-LD, localStorage autosave, copy result, shareable query-string links, dark mode, 360px+ responsive.

## License

MIT — see [LICENSE](LICENSE).
