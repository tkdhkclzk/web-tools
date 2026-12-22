# Web Tools Hub

무료 웹 도구를 한곳에 모은 정적 사이트입니다. 가입·설치 없이 브라우저에서 바로 사용하며, **새로운 무료 웹 도구가 매일 추가됩니다**.

A static hub of free, browser-based web tools — no sign-up, no install, and **new free web tools are added every day**.

登録・インストール不要でブラウザですぐ使える無料ウェブツールをまとめた静的サイトです。**新しい無料ウェブツールが毎日追加されます**。

## Live site

- KO: <https://tkdhkclzk.github.io/web-tools/>
- EN: <https://tkdhkclzk.github.io/web-tools/en/>
- JA: <https://tkdhkclzk.github.io/web-tools/ja/>

## Tools

| # | Tool | KO | EN | JA |
|---|------|----|----|----|
| 1 | Dividend ETF · Loan Interest Cash Flow Calculator | [열기](https://tkdhkclzk.github.io/dividend-loan-calculator/) | [Open](https://tkdhkclzk.github.io/dividend-loan-calculator/en/) | [開く](https://tkdhkclzk.github.io/dividend-loan-calculator/ja/) |
| 2 | Stock Dividend Calculator (종목별 예상 배당금 계산기) | [열기](https://tkdhkclzk.github.io/web-tools/stock-dividend-calculator/) | [Open](https://tkdhkclzk.github.io/web-tools/stock-dividend-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/stock-dividend-calculator/ja/) |
| 3 | Compound Growth Calculator (복리 · 적립식 투자 시뮬레이터) | [열기](https://tkdhkclzk.github.io/web-tools/compound-growth-calculator/) | [Open](https://tkdhkclzk.github.io/web-tools/compound-growth-calculator/en/) | [開く](https://tkdhkclzk.github.io/web-tools/compound-growth-calculator/ja/) |
| 4 | Interactive Market Chart — 1D/1W/1M/1Y/5Y/ALL (일·주·월·년 인터랙티브 시세 차트) | [열기](https://tkdhkclzk.github.io/web-tools/market-chart/) | [Open](https://tkdhkclzk.github.io/web-tools/market-chart/en/) | [開く](https://tkdhkclzk.github.io/web-tools/market-chart/ja/) |

New tools are added daily under `/{tool-slug}/` (e.g. `/some-tool/`, with `/en/` and `/ja/` variants when available).

## Structure

```
index.html      Korean landing page (/)
en/index.html   English landing page (/en/)
ja/index.html   Japanese landing page (/ja/)
styles.css      Shared stylesheet (responsive, light/dark)
sitemap.xml     Sitemap with hreflang alternates
robots.txt      Crawler rules
```

### Adding a new tool

1. Publish the tool in its own folder at `/{tool-slug}/`.
2. Add a card linking to it in `index.html`, `en/index.html` and `ja/index.html`.
3. Add the new URL to `sitemap.xml` (with hreflang alternates) and update `lastmod`.

## License

MIT — see [LICENSE](LICENSE).
