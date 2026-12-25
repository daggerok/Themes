# Themes ETFs

One searchable catalog of Themes ETFs. Sort, filter and compare the funds by return, yield and cost, pick several into a Watchlist and see which holdings repeat across them. Live at https://daggerok.github.io/Themes/

<a id="toc"></a>

- [Contents](#english)
  - [How to use](#how-to-use)
  - [Features](#features)
  - [Getting started](#getting-started)
  - [License](#license)
  - [Data reference](#reference)
    - [Column types and filters](#column-filters)
    - [Updating the data](#updating-the-data)
      - [Data sources](#data-sources)
      - [Metrics and caveats](#metrics)
      - [Update controls](#update-controls)
      - [Examples](#examples)
    - [TypeScript and verification](#verification)
    - [Brands table](#brands-table)
    - [Sibling applications](#sibling-applications)
- [Оглавление](#russian)
  - [Как пользоваться](#kak-polzovatsya)
  - [Возможности](#vozmozhnosti)
  - [Запуск для разработки](#zapusk)
  - [Лицензия](#licenziya)
  - [Справочник по данным, на английском](#reference)
    - [Типы колонок и фильтры](#column-filters)
    - [Обновление данных](#updating-the-data)
      - [Источники данных](#data-sources)
      - [Метрики и оговорки](#metrics)
      - [Настройки обновления](#update-controls)
      - [Примеры](#examples)
    - [TypeScript и проверка](#verification)
    - [Таблица брендов](#brands-table)
    - [Соседние приложения](#sibling-applications)

---

<a id="english"></a>

<a id="how-to-use"></a>
## How to use

1. Open https://daggerok.github.io/Themes/
2. Find funds with the search box or the filter row under the headers. A click on a header sorts by it, for example by `TR 1Y`, a second click turns the order around
3. Tick `Use` on the funds you want, the choice is remembered in this browser
4. Open the `Watchlist` tab: the holdings of the ticked funds are added up by security, and `# ETFs` says how many of the funds hold it
5. Open `Overview`, `Holdings`, `History` or `Distributions` for the fund you ticked last. A click on a ticker in the `ETFs` column of the Watchlist switches these tabs to that fund
6. Copy tickers or export the shown rows from the `☰` menu. The 📖 button opens the Guide with every column explained

[back to contents](#toc)

<a id="features"></a>
## Features

**Catalog**
- One row per Themes ETF: NAV, net assets, expense ratio, dividend and SEC yield, payment frequency, place in the 52-week range, inception, number of holdings and history rows
- Returns: year to date, 1 year, 3, 5 and 10 years as a total (TR) and per year (CAGR), since inception, with the Return As Of date
- Sort by any column. The table starts with the largest Net Assets, an unavailable value is a dash and sorts last in both directions
- `Columns` menu to show or hide columns
- `Sticky #` keeps the rank of a fund when filters hide its neighbours
- `Asset classes` menu when the brand has more than one class
- A closed fund keeps its row with a `Closed` badge, the search finds it by the word `closed`

**Search and filters**
- Search by ticker, fund name, category, exchange, CUSIP or ISIN, on the other tabs by the rows of that tab. Every tab keeps its own search
- A click on the empty search box, or `/`, opens a hint with examples from the funds of this brand
- Filter row under the headers: AND, OR, NOT, ranges, dates, regex and empty-value rules, all listed in [Column types and filters](#column-filters)
- Column type badges with auto-detection, a click changes the type
- `Clear Filters`, a button above the table while something narrows it

**Watchlist and fund tabs**
- Tick `Use` fund by fund, or the switch on `All ETFs` for the whole catalog
- Watchlist adds up the holdings of the ticked funds, one row per security: `# ETFs`, `Weight Sum`, `Max Weight`
- Repeated holdings show the overlap: the more of your funds hold a stock, the more its rise helps and its fall hurts. The real effect also depends on the weight of the stock in each fund
- Funds whose holdings did not load are named with a `Retry` button, holdings older than 10 days are named with their date
- Overview, Holdings, History and Distributions of the chosen fund

**Export and tools**
- `Copy Tickers` copies the tickers of the shown rows
- `Export .csv` saves the shown rows of the open tab with all their columns
- `Export .txt` saves only the tickers of the shown rows, one per line in the shown order, each once. It is off on a table without a `Ticker` column
- `Upload / Drop N-PORT XML` reads the holdings of a fund from its SEC Form N-PORT-P file in the browser, until the page is reloaded
- `Blacklist` hides funds from the catalog and the selection
- `Clear` resets the chosen parts of the saved state, the theme stays
- Light, dark and auto theme
- 📖 Guide: how the page works and a reference of every column, with one search
- The selection, sort, filters, columns, blacklist and theme are kept only in this browser

**Data**
- A ready static feed in `api/themes`, no server and no sign-in. The sources are in [Data sources](#data-sources)
- GitHub Actions updates it at least twice on every workday and once on Saturday, the hours are in [Update controls](#update-controls)
- The [ETFs hub](https://daggerok.github.io/ETFs/) shows the funds of all brands in one table from the same feeds

[back to contents](#toc)

<a id="getting-started"></a>
## Getting started

```bash
bunx degit daggerok/Themes#main ./Themes && cd Themes
bun install
bun run serve                      # http://localhost:1234
bun test
bun run build                      # the static site into dist/
./scripts/update-data.ts -l 3      # update 3 funds as a test
./scripts/update-data.ts --help    # every control with its default
```

- Stack: Bun, Parcel, Tailwind CSS 4 and plain TypeScript, the app is `src/main.tsx`
- `bun run serve` and `bun run build` copy `api/` into `dist/api`. The committed feed is complete, the site works with no update run
- `bun run build-github-pages` builds for the `/Themes/` public URL
- Data: `scripts/update-data.ts` writes `api/themes`, the defaults are in `scripts/update-data.config.json`. More: [Updating the data](#updating-the-data)
- Tickers published from TradingView are left alone by the data runs on GitHub for 60 minutes, more: [Values from TradingView](https://github.com/daggerok/investments#tradingview)
- A pull request runs the tests and the build, a push to `main` and a finished data run publish the site to GitHub Pages

[back to contents](#toc)

<a id="license"></a>
## License

MIT, see [LICENSE](LICENSE)

Themes ETFs, Themes Management Company LLC, and the fund names/tickers referenced here may be trademarks of their respective owners. This is an independent, unofficial tool; it is not affiliated with, endorsed by, or sponsored by Themes ETFs or Themes Management Company LLC. All data is reproduced from the issuer's public catalog and downloads, public SEC EDGAR filings and Yahoo Finance, for some tickers also from TradingView, for research purposes. All other trademarks, including index names, are the property of their respective owners. Nothing here is investment advice

[back to contents](#toc)

---

<a id="russian"></a>

Каталог ETF Themes с поиском. Сортируй, фильтруй и сравнивай фонды по доходности, дивидендам и расходам, добавляй несколько в Watchlist и смотри, какие позиции в них повторяются. Открыто на https://daggerok.github.io/Themes/ - интерфейс только на английском

<a id="kak-polzovatsya"></a>
## Как пользоваться

1. Открой https://daggerok.github.io/Themes/
2. Найди фонды через строку поиска или строку фильтров под заголовками. Клик по заголовку сортирует по нему, например по `TR 1Y`, второй клик меняет порядок на обратный
3. Отметь `Use` у нужных фондов, выбор запоминается в этом браузере
4. Открой вкладку `Watchlist`: позиции отмеченных фондов сложены по бумагам, а `# ETFs` показывает, сколько из этих фондов держат бумагу
5. Открой `Overview`, `Holdings`, `History` или `Distributions` для фонда, отмеченного последним. Клик по тикеру в колонке `ETFs` на вкладке Watchlist переключает эти вкладки на тот фонд
6. Скопируй тикеры или выгрузи показанные строки через меню `☰`. Кнопка 📖 открывает Guide с объяснением каждой колонки

[к оглавлению](#toc)

<a id="vozmozhnosti"></a>
## Возможности

**Каталог**
- Одна строка на каждый ETF Themes: NAV, активы фонда, коэффициент расходов, дивидендная доходность и SEC yield, частота выплат, место в диапазоне 52 недель, дата запуска, число позиций и строк истории
- Доходность: с начала года, за 1 год, за 3, 5 и 10 лет всего (TR) и в год (CAGR), с запуска фонда, с датой Return As Of
- Сортировка по любой колонке. Таблица начинается с самых больших Net Assets, недоступное значение показано прочерком и всегда стоит в конце
- Меню `Columns` для показа и скрытия колонок
- `Sticky #` сохраняет место фонда в списке, когда фильтры скрывают соседей
- Меню `Asset classes`, когда у бренда больше одного класса активов
- Закрытый фонд остаётся в таблице с меткой `Closed`, поиск находит его по слову `closed`

**Поиск и фильтры**
- Поиск по тикеру, названию фонда, категории, бирже, CUSIP или ISIN, на других вкладках по строкам этой вкладки. У каждой вкладки свой поиск
- Клик по пустой строке поиска или клавиша `/` открывает подсказку с примерами из фондов этого бренда
- Строка фильтров под заголовками: И, ИЛИ, НЕ, диапазоны, даты, регулярные выражения и правила для пустых значений, всё перечислено в разделе [Типы колонок и фильтры](#column-filters)
- Метки типов колонок с автоопределением, клик меняет тип
- `Clear Filters`, кнопка над таблицей, пока что-то её сужает

**Watchlist и вкладки фонда**
- Отмечай `Use` у отдельных фондов или включи переключатель на `All ETFs` для всего каталога
- Watchlist складывает позиции отмеченных фондов, одна строка на бумагу: `# ETFs`, `Weight Sum`, `Max Weight`
- Повторяющиеся позиции показывают пересечение: чем больше твоих фондов держат акцию, тем сильнее помогает её рост и вредит падение. Настоящий эффект зависит ещё и от веса акции в каждом фонде
- Фонды, чьи позиции не загрузились, названы рядом с кнопкой `Retry`, позиции старше 10 дней названы с их датой
- Overview, Holdings, History и Distributions выбранного фонда

**Экспорт и инструменты**
- `Copy Tickers` копирует тикеры показанных строк
- `Export .csv` сохраняет показанные строки открытой вкладки со всеми колонками
- `Export .txt` сохраняет только тикеры показанных строк, по одному в строке в показанном порядке, каждый один раз. Он выключен на таблице без колонки `Ticker`
- `Upload / Drop N-PORT XML` читает позиции фонда из его файла SEC Form N-PORT-P прямо в браузере, до перезагрузки страницы
- `Blacklist` скрывает фонды из каталога и из выбранных
- `Clear` сбрасывает выбранные части сохранённого состояния, тема остаётся
- Светлая, тёмная и автоматическая тема
- 📖 Guide: как работает страница и справочник по каждой колонке, с одним поиском
- Выбранные фонды, сортировка, фильтры, колонки, чёрный список и тема хранятся только в этом браузере

**Данные**
- Готовые статические данные в `api/themes`, без сервера и без входа. Источники в разделе [Источники данных](#data-sources)
- GitHub Actions обновляет их не реже двух раз каждый рабочий день и один раз в субботу, часы в разделе [Настройки обновления](#update-controls)
- [Хаб ETFs](https://daggerok.github.io/ETFs/) показывает фонды всех брендов в одной таблице из тех же данных

[к оглавлению](#toc)

<a id="zapusk"></a>
## Запуск для разработки

```bash
bunx degit daggerok/Themes#main ./Themes && cd Themes
bun install
bun run serve                      # http://localhost:1234
bun test
bun run build                      # статический сайт в dist/
./scripts/update-data.ts -l 3      # обновить 3 фонда для проверки
./scripts/update-data.ts --help    # все настройки со значениями по умолчанию
```

- Стек: Bun, Parcel, Tailwind CSS 4 и обычный TypeScript, приложение в `src/main.tsx`
- `bun run serve` и `bun run build` копируют `api/` в `dist/api`. Данные в репозитории полные, сайт работает без запуска обновления
- `bun run build-github-pages` собирает сайт для публичного адреса `/Themes/`
- Данные: `scripts/update-data.ts` пишет `api/themes`, значения по умолчанию в `scripts/update-data.config.json`. Подробнее: [Обновление данных](#updating-the-data)
- Тикеры, опубликованные из TradingView, обновления на GitHub не трогают 60 минут, подробнее: [Значения из TradingView](https://github.com/daggerok/investments#tradingview)
- Pull request запускает тесты и сборку, push в `main` и завершённое обновление данных публикуют сайт на GitHub Pages

[к оглавлению](#toc)

<a id="licenziya"></a>
## Лицензия

MIT, см. [LICENSE](LICENSE)

Themes ETFs, Themes Management Company LLC и упомянутые здесь названия и тикеры фондов могут быть товарными знаками их владельцев. Это независимый неофициальный инструмент без связи, одобрения или спонсорства со стороны Themes ETFs или Themes Management Company LLC. Все данные взяты из открытого каталога и загрузок эмитента, открытых отчётов SEC EDGAR и Yahoo Finance, для некоторых тикеров также из TradingView, в исследовательских целях. Все остальные товарные знаки, включая названия индексов, принадлежат их владельцам. Здесь нет инвестиционных рекомендаций

[к оглавлению](#toc)

---

<a id="reference"></a>

Data reference: filters, sources, metrics and controls, in English only

<a id="column-filters"></a>
## Column types and filters

Every column of the ETF catalog and of the Watchlist, Holdings, History and Distributions tabs has a type: text (`ABC`), number (`123`), percentage (`%`), money (`$`), date (`D`), date and time (`DT`) or time of day (`T`). The type is detected from the texts the column shows (80% of the filled cells must agree, otherwise text) and is written in the badge next to the column title: click it to cycle the type, Shift+click to return to auto-detection. Dates are read as `2024-06-15`, `6/15/2024`, `15.06.2024`, `Jun 15, 2024` or `15-Jun-2024`, date and time as `2024-06-15T09:30:00Z` or `2024-06-15 09:30`, time as `09:30`, `16:00:00` or `9:30 PM`

A row of filter inputs sits under the column headers (the `Filters` button hides it; `Clear Filters`, a button above the table while something narrows it, empties these filters and the search). Filters of different columns are combined with AND, the search box applies on top, and Copy Tickers and the exports use the filtered rows. Filters and type overrides are remembered in the browser. `Sticky #` (next to `Filters`, off by default, remembered in the browser) numbers the rows by their rank in the table sorted by the current column before the column filters, so a filtered fund keeps its rank and the numbers keep gaps; the sort, the search and the category and blacklist choices rank again. The catalog starts sorted by Net Assets, largest first, unavailable values sort last in both directions, and every export starts with the `#` column. The action buttons (Copy Tickers, Upload / Drop N-PORT XML, Export .csv, Export .txt, Clear, Blacklist) sit in the `☰ Actions` menu at the right end of the toolbar: `Enter`, `Space` or the down arrow opens it, the arrows move between the items, `Esc` or a click outside closes it. The 📖 button right before ☰ opens the Guide: how the page works and a reference of every column with its type badge and header tooltip, found by one search; ✕, `Esc` or a click on the dim page closes it. The red `Clear` item opens a dialog that lists what can be reset (the selection, searches, sort order, open tab, shown asset classes, shown columns, column filters and types, `Filters` on or off, `Sticky #`, remembered table views and the blacklist), all ticked the first time and afterwards as they were left at the last OK; `Enter` confirms, `Esc` or a click outside cancels, the theme is always kept, so the page looks like a first visit (also after a reload)

Inside one filter: a space means AND, a comma means OR, a leading `!` means NOT, `?` matches an empty or unavailable value and `!?` a value that is there; a value that is unavailable matches only `?` and negated conditions. An unquoted space ends the value, so quote values that contain one (`>="2024-06-15 09:30"`)

| Type | Examples |
| --- | --- |
| Text | `bank` contains, `"two words"`, `!bank`, `=exact`, `^starts`, `ends$`, `/regex/`, `tech, health` |
| Number, percentage, money | `>10`, `>=10 <50`, `=22` (matches what rounds to 22), `!=22`, `10..50`, `..50`, `10..`, `>1B` and `K` `M` `B` `T` suffixes, an optional `$` or `%` |
| Date, date and time | `>2024-06-01`, `2024` (the whole year), `2024-06` (the whole month), `2024-01..2024-06`, `today`, `yesterday`, `-7d..` (the last 7 days), `+2w`, `-3m`, `-1y` |
| Time | `>09:30`, `09:30..16:00`, `=12:00` (the whole minute) |

The `Columns` menu next to `Filters` lists every column of the ETF table from the first to the last, all of them shown by default, with a search box and the `All`, `Clear`, `Toggle` and `Reset` buttons. `Use` and `Ticker` are listed but locked. Hiding a column only removes it from the table: the filters, the sorting, the exports and Copy Tickers still use it. The choice is remembered in the browser (localStorage, never the data) and the menu is shown on the ETF catalog only

When the brand has more than one asset class, they are one `Asset classes` multi-select next to the `All ETFs` pill: every class is selected by default (= all ETFs), `Only` or unchecking narrows the table, and the `All ETFs` pill is lit only while nothing narrows it (all or none of the classes checked); clicking the pill clears the selection. The choice is remembered in the browser (localStorage, never the data)

[back to contents](#toc)

<a id="updating-the-data"></a>
## Updating the static Themes ETFs data

Run the updater with Bun:

```bash
bun test
bun ./scripts/update-data.ts
```

Run `bun ./scripts/update-data.ts -h` (or `--help`) to print the update controls and isolated-run example.

Every control has a default in `scripts/update-data.config.json`; the updater and the workflow resolve them through the same `resolveControls` function. Precedence: file defaults < `advanced` JSON < nonblank named workflow inputs < environment variable (`SEC_UA` only from the environment: the repository secret in the workflow). A blank named input inherits the file value, and a scheduled run uses the file defaults as-is.

The **Update Themes ETFs data** GitHub Actions workflow (`.github/workflows/update-data.yml`, scheduled, see [Update controls](#update-controls), and manually dispatchable) exposes 24 individual inputs plus an `advanced` JSON object (for example `{"SEC_YIELD":"0:5","VERBOSE":true}`) that reaches every remaining control, and commits `api/themes/**` and nothing else - a data run never rewrites app code or CI configuration. All supplied filters use **AND** logic.

<a id="data-sources"></a>
### Data sources

The app reads the static feed `./api/themes`, built from: official Themes ETFs catalog and daily full-holdings CSV downloads, Yahoo Finance price history/dividend events, and SEC EDGAR N-PORT-P holdings fallback

| Block | Source | Notes |
| --- | --- | --- |
| Fund universe, ticker, fund name, category, catalog NAV, market price, and expense ratio | [`themesetfs.com/etfs`](https://themesetfs.com/etfs) | The server-rendered catalog's `window.productsData` first-party entries. The current seed has 13 active Themes ETFs. |
| Holdings (daily), net assets, and shares outstanding | `https://themesetfs.com/storage/holdings/Holdings-<TICKER>.csv` | Direct official daily full-holdings CSV linked from each fund page. The parser reads `date`, `stock_ticker`, `cusip`, `security_name`, `shares`, `price`, `market_value`, `weightings`, `net_assets`, `shares_outstanding`, country, and sector fields. |
| Daily price history | Yahoo Finance public chart API | The feed stores daily Date / Close / adjusted Close / Volume rows. Adjusted close is rounded to cents before writing to prevent last-digit churn. |
| Dividend history and frequency | Yahoo Finance chart dividend events | Distribution rows contain ex-date and amount. Frequency is inferred from observed dates; `00 - None` is a requested display placeholder for no returned events, not proof that a fund never distributes. |
| Holdings fallback | SEC EDGAR Form **N-PORT-P**, Themes ETF Trust **CIK 0001976322** | Used only when the direct official holdings CSV is unavailable (also through the proxy), `EDGAR_FALLBACK` is on, the filing names the fund's own series (series id from SEC's `company_tickers_mf.json`; the fund name only when SEC lists no series) and its report period is strictly newer than the published holdings. The newest report period comes first and `primary_doc.xml` is read from the trust's own EDGAR folder. |

The direct Themes paths answered normal browser-style requests during the 2026-09-29 acceptance and initial-seed runs, but themesetfs.com answers some datacenter networks, including GitHub-hosted runners, with HTTP 403. On HTTP 403 / 429 / 5xx (or an unusable body) for the catalog or a holdings CSV, the updater reads the same public URL through the read-only `r.jina.ai` rendering proxy: the catalog is parsed from the proxied markdown table, and a CSV is parsed if the proxy returns it. The proxy is retried at most once, sits behind one global gate (at least 3.2 seconds between proxy request starts, raised to `REQUEST_SLEEP` when that is larger) and is skipped after the first rejected CSV, because `r.jina.ai` cannot render `application/octet-stream` downloads; after two direct 403 answers the direct attempt is skipped for the rest of the run. Direct requests stay on independent per-worker lanes paced by `REQUEST_SLEEP`, with bounded retries for network errors and HTTP 408 / 425 / 429 / 5xx.

When the official source is completely unavailable the previously published data is kept instead of aborting: an unreachable catalog reuses the published `index.json` fund list, and a fund whose holdings cannot be refreshed (CSV, proxy, and SEC fallback all failed) keeps its published holdings, labeled `retained` in `holdingsSource` and `source.retained`. The run fails loudly only when there is nothing published to fall back on (no previous catalog, or every requested ticker has neither fresh nor published holdings). The 403 path cannot be reproduced from a residential network; it is covered by offline tests that force 403 on every direct URL.

#### The daily holdings CSV

The download is a real daily CSV, not a browser-only export. `scripts/update-data.ts` includes a small, dependency-free RFC-4180 reader (`parseCsv`) that tolerates CRLF, quoted commas, and escaped quotes. The shared holdings sheets retain the provider's security name, stock ticker, CUSIP, shares, market value, and weighting; sector is displayed as the shared `Asset Category`, with the source money-market flag taking precedence where present.

`net_assets` and `shares_outstanding` are repeated on each daily CSV row and are lifted to fund-level metadata. The generated JSON is paginated (`001.json`, `002.json`, …), and stale page files are pruned when a fund's sheet shrinks.

#### Return arithmetic

The Themes site catalog supplies current NAV/market price, while the current source path does not provide a matching historical NAV-performance table. The app's YTD / 1-year / 3-year / 5-year / 10-year fields are therefore derived from Yahoo adjusted **market-price** closes, not represented as official NAV total returns. A horizon is published only when the history reaches back to it (the oldest row may start at most 5 days after the window start) and the fund is old enough for it: a fund younger than one year (calendar anniversary of Yahoo's first trade date, inclusive) publishes no 1-year return, and no 3, 5 or 10-year one or CAGR before those anniversaries. A younger fund, a `HISTORY_RANGE` window without published history to join, or a flat placeholder history (every close identical) gives `null` for that horizon and for its CAGR, never the since-inception return under a 3Y/5Y/10Y label. The returns block travels as one unit: when Yahoo fails, the previous returns, CAGRs, dividends and `performanceAsOf` are kept together.

<a id="metrics"></a>
### Metrics and caveats

| Metric | Status | Reason |
| --- | --- | --- |
| **YTD / 1 Yr / 3 Yr / 5 Yr / 10 Yr returns** | derived market-price return or a dash | The current static feed uses Yahoo adjusted closes for history; it does not claim an official Themes NAV performance series. |
| **Swing metrics** (`pctFrom52wHigh`, `athPrice`, `athDate`, `athBasis`, `pctFromAth`, `volatility1y`, `sigmaFromMean60d`, `high60d`, `low60d`) | number, date or text, `null` when the history is too short | Shared `swing` block, the formulas of the Stocks feed, from the split-adjusted, not dividend-adjusted daily `Close` column of the published history, with the last close as the price: `pctFrom52wHigh` is the last close against the highest close of the last 52 weeks (percent); `athPrice`, `athDate`, `athBasis` the highest close of the whole history, its date and the history it covers (`daily closes since <first date>`); `pctFromAth` the last close against `athPrice` (percent); `volatility1y` the annualized volatility of the last 252 daily log returns (percent, needs 253 closes); `sigmaFromMean60d` the distance of the last close from the mean of the last 60 closes in sample standard deviations; `high60d`, `low60d` the highest and lowest of the last 60 closes. Never `0`. |
| **Dividend metrics** (`dividendRate`, `dividendGrowth`, `dividendGrowth3y`, `dividendGrowth5y`, `dividendStreak`, `dividendCut10y`, `paymentsPerYear`, `payFrequency`) | number, text, `true` or `null` when unknown | Shared `dividends` block, the formulas of the Stocks feed, from the Yahoo Finance dividend events of the daily chart since listing (split adjusted; the published distribution table is not), one request per fund the run updates; a failed or truncated chart keeps the published values; never `0` for unknown. `dividendRate` is the sum of the last N regular distributions (N 52, 12, 4, 2, 1 by `payFrequency`) counted back from the newest while it is within 1.5 periods of the last bar, else of the regular ones of the last 12 calendar months, a special distribution (more than 3 times the usual one) left out and a cut of a quarterly or slower payer counted at its new level; `dividendGrowth`, `dividendGrowth3y`, `dividendGrowth5y` the last complete calendar year against 1, 3, 5 years earlier (3 and 5 as a yearly rate), the listing year is never a base; `dividendStreak` the complete calendar years in a row with a higher sum; `dividendCut10y` is `true` when a year of the last 10 paid more than 20% less than its base year and the next year did not come back; `paymentsPerYear` the regular distributions summed in `dividendRate`; `payFrequency` is `weekly`, `monthly`, `quarterly`, `semiannual`, `annual` or `irregular` from the calendar months of the distributions with ex-dates in the last 12 months, `null` for a fund under a year old that is not visibly monthly. |
| **Benchmark metrics** (`perf1y` ... `perfSi`, `maxDrawdown1y` ... `maxDrawdown10y`, `vsSpy*`, `vsQqq*`, `beta1ySpy`, `corr1ySpy`, `upCapture3ySpy`, `downCapture3ySpy`, `relStrength3mSpy`, `stressReturnSpy`, `stressBasisSpy`, the same for `Qqq`, `benchmarkAsOf`) | number, text or `null` | Shared `benchmark` block, against SPY and QQQ from the same Yahoo daily chart (`close` for price metrics, `adjclose` for total-return metrics), read from the same Yahoo request as the dividend metrics, plus one SPY and one QQQ chart per run; horizons start on the calendar date 1, 3, 5 or 10 years before the last bar; a failed or incomplete chart keeps the published values; `null` (never `0`) for a fund younger than the horizon. `perf1y`, `perf3y`, `perf5y`, `perf10y`, `perfSi` are the price return over the horizon and since listing (split adjusted, dividends not included), in percent; `maxDrawdown1y` ... `maxDrawdown10y` the deepest fall from a running peak of the adjusted close, in percent; `vsSpy1y` ... `vsSpy10y`, `vsQqq1y` ... `vsQqq10y` the total-return CAGR minus the benchmark's over the same dates, in percentage points a year; `beta1ySpy`, `corr1ySpy`, `beta1yQqq`, `corr1yQqq` the beta and correlation of the last 252 daily log returns against the benchmark; `upCapture3ySpy`, `downCapture3ySpy`, `upCapture3yQqq`, `downCapture3yQqq` the upside and downside capture over the last 36 complete months, in percent; `relStrength3mSpy`, `relStrength3mQqq` the 3-month price return minus the benchmark's, in percentage points; `stressReturnSpy`, `stressBasisSpy`, `stressReturnQqq`, `stressBasisQqq` the total return during the benchmark's latest fall of 10% or more in the last 5 years, and that episode (`SPY -19% 2025-02-19 to 2025-04-08`); `benchmarkAsOf` the last date the fund and SPY (else QQQ) have in common. |
| **Price ranges** (`api/themes/ranges.json`, not in `index.json`) | per fund the lowest and highest daily close of nine windows `1W`, `1M`, `1Q`, `6M`, `1Y`, `2Y`, `3Y`, `5Y`, `10Y`, `null` for a window the fund is too young for | Shared `price-ranges` block, the rules of the Stocks feed and of the workspace pattern `price-ranges-feed`: split adjusted closes, not dividend adjusted, with the last close (`close`, `asOf`) and the first one (`since`), one fund per line. Read from the same Yahoo request as the dividend metrics (no extra request). A window starts 7 days (1W) or 1 to 120 calendar months before the last close and includes that day; a window the fund is too young for is `null` in `low` and `high` (never a range since listing). A failed or truncated chart keeps the published entry, a fund without data has none, `generatedAt` moves only when a range moved. |
| **Candles** (`api/themes/candles.json`, not in `index.json`) | per fund the last three candles (the one before the previous, the previous, the current) of `D`, `W`, `M`, `Q`, `Y`, `null` for a period without bars, and the highest close before the previous and before the current month (`ath`) | Shared `candles` block, the rules of the Stocks feed and of the workspace pattern `candles-feed`: by daily closes (split adjusted, not dividend adjusted; a candle is `[start, low, high, close]`, a week starts on Monday), with the last close (`close`, `asOf`) and the first one (`since`), one fund per line. Read from the same Yahoo request as the dividend metrics (no extra request). A failed or truncated chart keeps the published entry, a fund without data has none, `generatedAt` moves only when a candle moved. |
| **`returnsBasis`** | always present, non-empty text | Says how returns are computed: here `derived from Yahoo Finance adjusted market-price closes (estimate, not official Themes ETFs NAV total returns)`. Never empty or `-`. |
| **`performanceAsOf`** | `YYYY-MM-DD` or `null` | Date the returns are as of: the last Yahoo close in the published history (not the NAV date). Kept from the previous publication when Yahoo is unavailable; `null` when the fund has no history yet. |
| **Dividend yield / frequency** | derived from Yahoo events or `00 - None` | The source path is Yahoo dividend events, not an official Themes distribution-history table. `00 - None` only means no usable events were returned for the feed. |
| **30-Day SEC Yield** | a dash | The current Themes catalog/CSV pipeline does not publish a matching SEC-yield field. |
| **CUSIP / ISIN at fund level, inception date, premium / discount, bid-ask spread, documents** | a dash unless a future common schema supplies it | They are not claimed from the catalog/CSV source currently used by this feed. |
| **Recent price history** | short but published as returned, returns `null` | LGCF, LIMI, and SMCF had five flat Yahoo daily rows in the 2026-09-29 initial seed; the rows are published as returned, but their returns, CAGRs and yield are `null` (a flat placeholder carries no return information). |
| **`dividendYieldBasis`** | `computed-trailing-12m` or `null` | Themes publishes no yield, so every non-null `dividendYield` is computed by the updater: Yahoo distributions of the last 12 months over the catalog NAV. The code is `null` exactly when `dividendYield` is `null`, and it is kept together with a retained yield. Present (possibly `null`) on every row, including catalog-only rows. |
| **Dividend yield** | `null` without a distribution in the last 12 months | A fund with no Yahoo distribution event in the trailing 12 months has an unknown yield (`null`, text a dash), not a published `0.00%`. |
| **Catalog-only funds** | `dataFile: null`, all metrics `null` | A catalog fund whose holdings could never be fetched has an index row without `funds/<T>/` data: `dataFile` is `null` and `metrics` carries the full key set with every value `null`. |
| **Funds leaving the catalog** | removed from the feed | When the official catalog is read successfully and no longer lists a published fund, its row and `funds/<T>/` folder are removed (`DROPPED FUNDS` in the run output), unless more than 3 funds (or 2% of the published ones) are missing at once (then the catalog is treated as truncated and nothing is removed); a catalog-only row the live catalog no longer lists (for example an old mistyped `TICKERS` entry) is always dropped. `NEW FUNDS: A, B` is printed (and added to `$GITHUB_STEP_SUMMARY`) when a fund is published for the first time, also when its first read failed and a later run succeeds; `NEW FUNDS (not published yet): C` names new catalog funds whose first read failed. |
| **Retained data** | previous publication kept, labeled | When the catalog or a fund's holdings cannot be refreshed from any source, the published values stay and `holdingsSource` / `source.retained` say so; nothing is zeroed. A fund is written only after all of its sources were read: pages first, then `meta.json`, stale pages last; a fund rejected by a data filter (`AUM`, yields, return ranges) is left exactly as published. Every request has a 45 s timeout (headers and body), retried like any other failure, and a run stops taking new funds after 25 minutes and still writes the index. The `r.jina.ai` proxy receives a generic User-Agent, never the SEC contact. |
| **SEC N-PORT-P fallback** | used only when strictly newer | The daily issuer CSV is usually newer than any N-PORT report, so a published CSV sheet is kept (`not newer`) and a filing replaces only an older sheet or fills a fund with nothing published. N-PORT identifiers are the position's own (a derivative never takes its reference security's CUSIP or ticker), a ticker is set only for a U.S. equity traded in USD and never on two different securities, and a missing weight, value or share count stays empty (never `0`). |
| **Dates** | calendar text | CSV, published and Yahoo dates are read as plain calendar text (ISO, U.S. and month-name forms), never through the local time zone, so local runs match CI. |
| **SEDOL / FIGI / coupon / maturity** | always a dash | The direct Themes holdings CSV fields currently parsed by this feed do not provide these values. |

<a id="update-controls"></a>
### Update controls

Keys of `scripts/update-data.config.json`; also accepted as environment variables and, for the ones without a dedicated workflow input (`SEC_YIELD`, `HISTORY_RANGE`, `SEC_UA`, `VERBOSE`, `USE_SYSTEM_CA`), through `advanced`. Every control also reads `THEMES_<NAME>` from the environment (for example `THEMES_CONCURRENCY=7`, `THEMES_TICKERS="BOTT CLOD"`), and `HISTORICAL_PAGE_SIZE` is an alias of `HISTORY_PAGE_SIZE`. Aliases sit in the environment layer: the plain name wins when both are set, an explicitly empty alias counts as set, and validation is the same.

| Control | Default | Meaning |
| --- | --: | --- |
| `MAX_FETCHES` | `0` | Funds to process; `0` = full pass. A positive value resumes after the cursor in `api/themes/update-state.json` and wraps around to the first fund of the filtered set; a `TICKERS` run never reads, writes or deletes the cursor. |
| `TICKERS` | `""` | Space/comma-separated ticker allowlist; it is ANDed with every other filter. A ticker that is neither in the live catalog nor a published fund is an error before any fund request (nothing is written). |
| `CATEGORY` | `""` | Case-insensitive substring match on the official Themes catalog category. |
| `AUM` | `:` | `min:max` net-assets range; accepts `K` / `M` / `B` / `T` suffixes and `nano` / `micro` / `small` / `mid` / `large` presets. |
| `TER` / `DIVIDEND_YIELD` / `SEC_YIELD` | `:` | Numeric `min:max` ranges in percent. Dividend data is derived from Yahoo events; SEC Yield is currently absent. |
| `PERFORMANCE_YTD`, `PERFORMANCE_1Y`, `PERFORMANCE_3Y`, `PERFORMANCE_5Y`, `PERFORMANCE_10Y` / `TOTAL_RETURN_YTD`, `TOTAL_RETURN_1Y`, `TOTAL_RETURN_3Y`, `TOTAL_RETURN_5Y`, `TOTAL_RETURN_10Y` | `:` | `min:max` filters on the derived adjusted-market-price return metrics. |
| `CONCURRENCY` / `REQUEST_SLEEP` | `2` / `1` | Parallel workers and seconds between request starts within each worker lane for direct requests; `r.jina.ai` proxy fallback requests share one global gate of at least 3.2 seconds between starts. Keep requests polite. |
| `HOLDINGS_PAGE_SIZE` / `HISTORY_PAGE_SIZE` | `250` / `1000` | Rows per generated JSON page. |
| `MAX_RETRIES` | `3` | Integer >= 1: retries after the initial request for network errors and HTTP 408 / 425 / 429 / 5xx. |
| `HISTORY_RANGE` | `max` | `max` or `Ny` (for example `5y`): limits the Yahoo history request window (explicit `period1`/`period2`); a window keeps the older published history and distributions (rescaled by the overlapping days), and a window that does not join them keeps the published history and returns. |
| `EDGAR_FALLBACK` | `true` | Try the fund's own SEC N-PORT-P holdings when an official CSV cannot be obtained; used only when strictly newer than the published holdings. |
| `SKIP_YAHOO` / `SKIP_THEMES` | `false` | Retain prior history or catalog/holdings data while skipping the corresponding provider stage. |
| `SEC_UA` | the line of `~/.config/daggerok/sec-ua` | SEC User-Agent with your contact (`<your name> <your email>`); SEC policy requires automated tools to declare one. Never in a repo file. Order: the environment variable `SEC_UA` (your shell; in the workflow the repository secret `SEC_UA`, masked, passed only to the updater step, never a workflow input), else the one line of `~/.config/daggerok/sec-ua` (outside every repo: the first run of `investments/scripts/update-data.sh` asks for it once and saves it there), else blank: no request reaches SEC EDGAR, the EDGAR fallback is skipped with one `[ notice    ]` line and the published data is kept. Redacted in logs |
| `VERBOSE` | `false` | Print retry and fallback notices. |
| `USE_SYSTEM_CA` | `auto` | TLS trust store: `auto` restarts the updater once with Bun's `--use-system-ca` when a request fails with an untrusted-certificate error; `true` always uses the system CA store; `false` never restarts. Not an individual workflow input: use `advanced`, the config file or the CLI environment. |

`TICKERS` combines with category/AUM/TER/yield/return filters using AND logic; it does not override them. Funds not selected for a successful update retain their previously published metadata and data files, so a bounded or partly failed run cannot empty the site.

The data commit of the workflow (and of `investments/scripts/update-data.sh`) is the shared `scripts/data-commit.ts`: a run whose values did not change commits nothing (our own `generatedAt`-like stamps are ignored, issuer dates such as `asOf` are data), every data commit is `chore(data): update data`, and 10 or more data commits in a row at the tip of `main` become one commit (`--force-with-lease`, the files stay the same and no other commit is rewritten; repository variable `SQUASH_AFTER`, `0` = never).

The data schedule of the workflow: it starts every workday at 8:05, 12:10, 16:20 and 22:10, and on Saturday at 8:05 New York time, minutes computed for this repo from measured run times so that the data apps sharing a source start one after another instead of all at once. `scripts/slot-guard.ts` lets one successful run serve a slot (from one planned start to the next, read from the workflow's own cron lines): a late or second automatic start (the schedule, or a dispatch with `advanced` `{"starter":"..."}`) ends green in seconds, a manual run always runs. When every fund failed (the provider refused the runner), the workflow starts itself once more on a fresh runner (`advanced` `{"attempt":2}`), never more than once.

<a id="examples"></a>
### Examples

```bash
./scripts/update-data.ts -l 3   # for tests: 3 funds, same as MAX_FETCHES=3
MAX_FETCHES=10 bun ./scripts/update-data.ts
TICKERS="BOTT CLOD AUMI" bun ./scripts/update-data.ts
AUM="10M:1B" TER=":0.35" bun ./scripts/update-data.ts
CATEGORY="Commodities" bun ./scripts/update-data.ts
```

[back to contents](#toc)

<a id="verification"></a>
## TypeScript and verification

The browser app lives in `src/`: `index.html` is the markup, `index.css` Tailwind CSS 4 with the component styles, `main.tsx` the TypeScript app. Parcel bundles them into `dist/`. Bun runs TypeScript out of the box, so there is no `tsconfig.json` and no `typescript` package, and none is added. `.github/workflows/github-pages.yml` deploys `dist/` to GitHub Pages

Verification before every publish:

```bash
bun install --frozen-lockfile
bun test
bun build --target=bun scripts/update-data.ts --outfile=/dev/null
git diff --check
```

`bun test` runs `scripts/update-data.test.ts`, small samples inside the file, and checks that the config file has exactly the controls of the updater. It does not check types

[back to contents](#toc)

<a id="brands-table"></a>
## Brands table

| Brand | Where to get the data |
| --- | --- |
| **AAM** | [aamlive.com](https://www.aamlive.com/ETF) \| [AAM](https://daggerok.github.io/AAM/) |
| **abrdn (Aberdeen)** | [aberdeeninvestments.com](https://www.aberdeeninvestments.com/en-us/investor/funds/etfs) \| [aberdeen](https://daggerok.github.io/aberdeen/) |
| **Amplify** | [amplifyetfs.com](https://amplifyetfs.com/) \| [Amplify](https://daggerok.github.io/Amplify/) |
| **ARK Invest** | [ark-funds.com](https://www.ark-funds.com/our-etfs/) \| [ARK](https://daggerok.github.io/ARK/) |
| **Capital Group** | [capitalgroup.com](https://www.capitalgroup.com/advisor/investments/exchange-traded-funds.html) \| [Capital-Group](https://daggerok.github.io/Capital-Group/) |
| **Fidelity** | [fidelity.com](https://www.fidelity.com/etfs) \| [Fidelity](https://daggerok.github.io/Fidelity/) |
| **First Trust** | [ftportfolios.com](https://www.ftportfolios.com/Retail/etf/etflist.aspx) \| [First-Trust](https://daggerok.github.io/First-Trust/) |
| **Franklin Templeton** | [franklintempleton.com](https://www.franklintempleton.com/investments/options/exchange-traded-funds) \| [Franklin](https://daggerok.github.io/Franklin/) |
| **Global X** | [globalxetfs.com/explore](https://www.globalxetfs.com/explore) \| [Global-X](https://daggerok.github.io/Global-X/) |
| **Goldman Sachs** | [am.gs.com](https://am.gs.com/en-us/individual/funds?locale=en-us&audience=individual&sf=funds&filters=funds%7CETF&limit=100) \| [Goldman-Sachs](https://daggerok.github.io/Goldman-Sachs/) |
| **Invesco** | [invesco.com](https://www.invesco.com/us/en/financial-products/etfs.html) \| [Invesco](https://daggerok.github.io/Invesco/) |
| **iShares** | [ishares.com](https://www.ishares.com/) \| [iShares](https://daggerok.github.io/iShares/) |
| **JPMorgan** | [am.jpmorgan.com](https://am.jpmorgan.com/us/en/asset-management/adv/products/fund-explorer/etf) \| [JPMorgan](https://daggerok.github.io/JPMorgan/) |
| **NEOS** | [neosfunds.com](https://neosfunds.com/#explore-etfs) \| [Neos](https://daggerok.github.io/Neos/) |
| **Northern Trust** | [etfs.ntam.northerntrust.com](https://etfs.ntam.northerntrust.com/us/en/individual/funds) \| [Northern-Trust](https://daggerok.github.io/Northern-Trust/) |
| **Pacer ETFs** | [paceretfs.com](https://www.paceretfs.com/products/) \| [Pacer](https://daggerok.github.io/Pacer/) |
| **Parametric** | [eatonvance.com](https://www.eatonvance.com/products/etfs.html) \| [Parametric](https://daggerok.github.io/Parametric/) |
| **ProShares** | [proshares.com](https://www.proshares.com/our-etfs/find-proshares-etfs) \| [ProShares](https://daggerok.github.io/ProShares/) |
| **Schwab** | [schwabassetmanagement.com](https://www.schwabassetmanagement.com/products) \| [Schwab](https://daggerok.github.io/Schwab/) |
| **SP Funds** | [sp-funds.com](https://www.sp-funds.com/) \| [SP-Funds](https://daggerok.github.io/SP-Funds/) |
| **SPDR** | [ssga.com](https://www.ssga.com/us/en/intermediary/etfs/fund-finder) \| [SPDR](https://daggerok.github.io/SPDR/) |
| **Sprott ETFs** | [sprottetfs.com](https://sprottetfs.com/) \| [Sprott](https://daggerok.github.io/Sprott/) |
| **Tema ETFs** | [temaetfs.com](https://temaetfs.com/funds) \| [Tema](https://daggerok.github.io/Tema/) |
| **Themes ETFs** | [themesetfs.com/etfs](https://themesetfs.com/etfs) \| [Themes](https://daggerok.github.io/Themes/) |
| **VanEck** | [vaneck.com](https://www.vaneck.com/us/en/etf-mutual-fund-finder/) \| [VanEck](https://daggerok.github.io/VanEck/) |
| **Vanguard** | [investor.vanguard.com](https://investor.vanguard.com/etf/list) \| [Vanguard](https://daggerok.github.io/Vanguard/) |
| **VictoryShares** | [vcm.com VictoryShares ETFs](https://www.vcm.com/products/victoryshares-etfs/victoryshares-etfs-list) \| [VictoryShares](https://daggerok.github.io/VictoryShares/) |
| **WisdomTree** | [wisdomtree.com](https://www.wisdomtree.com/investments) \| [WisdomTree](https://daggerok.github.io/WisdomTree/) |
| **Xtrackers** | [etf.dws.com](https://etf.dws.com/en-us/etf-products/) \| [Xtrackers](https://daggerok.github.io/Xtrackers/) |

[back to contents](#toc)

<a id="sibling-applications"></a>
## Sibling applications

| Application | Data provider | Repository |
| --- | --- | --- |
| AAM | Official AAM catalog/detail HTML + full holdings XLS + SEC N-PORT holdings fallback + Yahoo market history/dividends | [AAM](https://github.com/daggerok/AAM) |
| abrdn (Aberdeen) | Official Aberdeen gateway + SEC N-PORT holdings fallback + Yahoo history/dividends | [aberdeen](https://github.com/daggerok/aberdeen) |
| Amplify | Amplify ETFs Firestore data feed + SEC EDGAR N-PORT-P holdings fallback + Yahoo Finance history/dividends | [Amplify](https://github.com/daggerok/Amplify) |
| ARK Invest | ark-funds.com fund pages + overview/NAV-history/performance JSON + official daily holdings CSV + SEC EDGAR N-PORT-P holdings fallback + Yahoo Finance distributions/history fallback | [ARK](https://github.com/daggerok/ARK) |
| Capital Group | Official Capital Group fund data + SEC N-PORT holdings fallback + Yahoo history fallback | [Capital-Group](https://github.com/daggerok/Capital-Group) |
| Fidelity | SEC EDGAR N-PORT-P + Yahoo Finance | [Fidelity](https://github.com/daggerok/Fidelity) |
| First Trust | ftportfolios.com official ETF list + fund summary, holdings, distribution and price-history export pages + SEC EDGAR N-PORT-P holdings fallback + Yahoo Finance history fallback | [First-Trust](https://github.com/daggerok/First-Trust) |
| Franklin Templeton | franklintempleton.com ETF listings + product pages + SEC EDGAR N-PORT-P | [Franklin](https://github.com/daggerok/Franklin) |
| Global X | globalxetfs.com Next.js catalog and fund pages + dated full-holdings CSV | [Global-X](https://github.com/daggerok/Global-X) |
| Goldman Sachs | am.gs.com fund data API (catalog, fund details, daily full holdings) + SEC EDGAR N-PORT-P holdings fallback | [Goldman-Sachs](https://github.com/daggerok/Goldman-Sachs) |
| Invesco | invesco.com fund pages and sitemap + official Invesco fund API (monthly returns, NAV, AUM, yields, daily holdings, expense ratio) + SEC EDGAR N-PORT-P holdings fallback + Yahoo Finance history/dividends | [Invesco](https://github.com/daggerok/Invesco) |
| iShares | iShares (BlackRock) product workbooks | [iShares](https://github.com/daggerok/iShares) |
| JPMorgan | am.jpmorgan.com fund explorer + product-data JSON | [JPMorgan](https://github.com/daggerok/JPMorgan) |
| NEOS | neosfunds.com lineup table + official fund pages + daily holdings CSV | [Neos](https://github.com/daggerok/Neos) |
| Northern Trust | etfs.ntam.northerntrust.com funds list + per-fund CSV/JSON downloads | [Northern-Trust](https://github.com/daggerok/Northern-Trust) |
| Pacer ETFs | paceretfs.com product catalog and fund pages (Cloudflare WAF; r.jina.ai proxy fallback) + SEC EDGAR N-PORT-P (Pacer Funds Trust) + Yahoo Finance history/dividends | [Pacer](https://github.com/daggerok/Pacer) |
| Parametric | eatonvance.com ETF catalog and Parametric product pages + SEC EDGAR N-PORT-P holdings + Yahoo Finance history/dividends | [Parametric](https://github.com/daggerok/Parametric) |
| ProShares | proshares.com ETF finder + fund pages + official data host | [ProShares](https://github.com/daggerok/ProShares) |
| Schwab | schwabassetmanagement.com product pages + CSV exports | [Schwab](https://github.com/daggerok/Schwab) |
| SP Funds | sp-funds.com homepage catalog, fund pages and daily holdings CSV + SEC EDGAR N-PORT-P holdings fallback + Yahoo Finance history/dividends | [SP-Funds](https://github.com/daggerok/SP-Funds) |
| SPDR | SSGA / State Street public feeds | [SPDR](https://github.com/daggerok/SPDR) |
| Sprott ETFs | sprottetfs.com fund pages + SEC EDGAR N-PORT-P (Sprott Funds Trust) + Yahoo Finance history/dividends | [Sprott](https://github.com/daggerok/Sprott) |
| Tema ETFs | Tema official fund pages + dated daily holdings CSV; SEC EDGAR N-PORT-P holdings fallback only + Yahoo Finance price/history/dividend fallback | [Tema](https://github.com/daggerok/Tema) |
| Themes ETFs | themesetfs.com catalog + daily holdings CSV + Yahoo Finance history/dividends + SEC N-PORT-P holdings fallback | [Themes](https://github.com/daggerok/Themes) |
| VanEck | vaneck.com ETF finder + product pages | [VanEck](https://github.com/daggerok/VanEck) |
| Vanguard | Vanguard product pages + SEC EDGAR N-PORT-P | [Vanguard](https://github.com/daggerok/Vanguard) |
| VictoryShares | VCM VictoryShares catalog and product JSON + SEC EDGAR N-PORT-P holdings fallback + Yahoo Finance adjusted-market-price history | [VictoryShares](https://github.com/daggerok/VictoryShares) |
| WisdomTree | WisdomTree product table + SEC EDGAR N-PORT-P + Yahoo Finance | [WisdomTree](https://github.com/daggerok/WisdomTree) |
| Xtrackers | Official DWS catalog/US sitemap + PDP/XLSX + SEC N-PORT-P holdings fallback + Yahoo Finance daily prices/history/dividends | [Xtrackers](https://github.com/daggerok/Xtrackers) |

[back to contents](#toc)
