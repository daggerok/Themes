/// <reference types="bun" />
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import {
  CLOSED_FUNDS, CONTROL_NAMES, HOLDINGS_GUARD_RELAX, HttpError, PROXY_PREFIX, PROXY_SLEEP_MS, RETURNS_BASIS,
  calculateReturn, closedFund, createProxyGate, createRequestGate, deriveReturns, dividendYieldBasisFor, emptyMetrics, fetchOfficialText, fetchWithRetry,
  formatDividendFrequency, holdingsWeightCount, inferDistributionFrequency, installSystemCa, isCertError, isFlatHistory, main,
  nportHoldingsSheet, nportIsFresh, nportTickers, parseAumRange, parseCsv, parseNportFiling, parseRange, parseSecCompanyNames,
  parseSecFundTickers, parseThemesCatalog, parseThemesCatalogMarkdown, parseThemesHoldingsCsv,
  parseYahooChart, performanceFields, proxyEligible, readConfig, resetIssuerState, resetSecState, resolveControls, retainedLabel,
  rotateFromCursor, runtimeControls, samePublishedContent, setApiRoot, skeletonEntry, stableStringify, stripProxyPreamble,
  trailingDividendYield, withPerformanceFields, holdingsGuard, yahooChartUrl, priceRangeStart, candlePeriodStart, candlePeriodShift,
  cliFlags, CLI_FLAGS_HELP,
} from './update-data.ts';

// ---------------------------------------------------------------------------
// Shared setup: clean environment, pinned TZ, restored fetch / cwd / exit code / console / clock
// ---------------------------------------------------------------------------
const scriptsDir = new URL('.', pathToFileURL(__filename).href).pathname;
const file = JSON.parse(readFileSync(path.join(scriptsDir, 'update-data.config.json'), 'utf8')) as Record<string, string>;
const realFetch = globalThis.fetch;
const realCwd = process.cwd();
const realExitCode = process.exitCode;
const realConsole = { log: console.log, warn: console.warn, error: console.error };
const realSetTimeout = globalThis.setTimeout;
const realNow = Date.now;
const savedEnv = { ...process.env };
const tempDirs: string[] = [];
const isControlVar = (key: string): boolean =>
  (CONTROL_NAMES as readonly string[]).includes(key) || key.startsWith('THEMES_') || ['HISTORICAL_PAGE_SIZE', 'NODE_USE_SYSTEM_CA', 'ETF_UPDATER_SYSTEM_CA', 'GITHUB_STEP_SUMMARY'].includes(key);

beforeEach(() => {
  for (const key of Object.keys(process.env)) if (isControlVar(key)) delete process.env[key];
  process.env.TZ = 'UTC';
});
afterEach(() => {
  process.chdir(realCwd);
  setApiRoot();
  globalThis.fetch = realFetch;
  globalThis.setTimeout = realSetTimeout;
  Date.now = realNow;
  process.exitCode = realExitCode ?? 0;
  Object.assign(console, realConsole);
  resetIssuerState();
  resetSecState();
  for (const key of Object.keys(process.env)) if (!(key in savedEnv)) delete process.env[key];
  Object.assign(process.env, savedEnv);
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A fake clock: Date.now and setTimeout advance together, so paced waits are exact and instant. */
function fakeClock(): { waits: number[]; now: () => number } {
  let clock = 1_800_000_000_000;
  const waits: number[] = [];
  Date.now = () => clock;
  globalThis.setTimeout = ((callback: () => void, ms = 0) => { waits.push(ms); clock += ms; return realSetTimeout(callback, 0); }) as unknown as typeof setTimeout;
  return { waits, now: () => clock };
}

// ---------------------------------------------------------------------------
// Small inline samples (no fixture files)
// ---------------------------------------------------------------------------
// the live page names window.productsData in an Alpine attribute (with product_url templates) before the assignment
const catalogHtml = `<div x-data="sortableCompareTable(window.productsData)"><a :href="product.externalLink ? product.product_url : product.product_url + '/?utm_source=themesetfs'">x</a></div>
<script>window.productsData = [
  { ticker: 'BOTT', externalLink: false, fund: "Humanoid Robotics ETF", category: "Thematic", nav: '42.61', price: '42.62', expense: '0.35',
    product_url: 'https://themesetfs.com/etfs/bott', product_factsheet: 'https://themesetfs.com/documents/BOTT.pdf' },
  { ticker: 'OUTSIDE', externalLink: true, fund: "External product", category: "Other", nav: '1.00', price: '1.00', expense: '0.00', product_url: 'https://example.invalid/etfs/outside' }
];</script>`;
const catalogMarkdown = `Title: Our ETFs

URL Source: https://themesetfs.com/etfs

Markdown Content:
| Ticker | Fund Name | Category | NAV | Market Price* | Expense Ratio | Factsheet | Prospectus |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [AALG](https://leverageshares.com/us/etfs/x/)[AALG](https://leverageshares.com/us/etfs/x/) | [2x Long AAL](https://leverageshares.com/us/etfs/x/) | Leveraged | $1.00 | $1.00 | 1.15% | [](https://leverageshares.com/f.pdf) | [](https://leverageshares.com/p.pdf) |
| [BOTT](https://themesetfs.com/etfs/bott)[BOTT](https://themesetfs.com/etfs/bott) | [Humanoid Robotics ETF](https://themesetfs.com/etfs/bott) | Thematic | $41.76 | $42.05 | 0.35% | [](https://themesetfs.com/documents/BOTT.pdf) | [](https://themesetfs.com/documents/BOTT-P.pdf) |
`;
const holdingsFixture = `id,date,account,stock_ticker,cusip,security_name,shares,price,market_value,weightings,net_assets,shares_outstanding,creation_units,money_market_flag,country_code,country_full,sector\n1,2026-09-29,BOTT,"002747 C2",BFCCQJ9,"Estun, Automation Co Ltd",263600.000000,28.450000,1117198.74,1.70,65732424.000000,1580000,158.0000,0,CH,China,Industrials\n2,2026-09-29,BOTT,"056080 KS",6421876,"Yujin Robot Co Ltd",385585.000000,11810.000000,3336698.19,5.08,65732424.000000,1580000,158.0000,1,SK,Korea,"Consumer Cyclicals"\n`;
const NOW = new Date('2026-10-02T00:00:00Z');
// the 52-week range keys every index row gets from its published history pages (shared range-52w block)
const RANGE_KEYS = ['week52Low', 'week52High', 'range52w', 'range52wClose', 'range52wAsOf', 'range52wSince', 'range52wBasis'];
// the nine swing keys after them, from the Close column of the same history pages (shared swing block)
const DIVIDEND_KEYS = ['dividendRate', 'dividendGrowth', 'dividendGrowth3y', 'dividendGrowth5y', 'dividendStreak', 'dividendCut10y', 'paymentsPerYear', 'payFrequency'];
// the 32 benchmark keys against SPY and QQQ before the two tail keys (shared benchmark block)
const BENCHMARK_KEYS = ['perf1y', 'perf3y', 'perf5y', 'perf10y', 'perfSi', 'maxDrawdown1y', 'maxDrawdown3y', 'maxDrawdown5y', 'maxDrawdown10y',
  'vsSpy1y', 'vsSpy3y', 'vsSpy5y', 'vsSpy10y', 'beta1ySpy', 'corr1ySpy', 'upCapture3ySpy', 'downCapture3ySpy', 'relStrength3mSpy', 'stressReturnSpy', 'stressBasisSpy',
  'vsQqq1y', 'vsQqq3y', 'vsQqq5y', 'vsQqq10y', 'beta1yQqq', 'corr1yQqq', 'upCapture3yQqq', 'downCapture3yQqq', 'relStrength3mQqq', 'stressReturnQqq', 'stressBasisQqq', 'benchmarkAsOf'];
const SWING_KEYS = ['pctFrom52wHigh', 'athPrice', 'athDate', 'athBasis', 'pctFromAth', 'volatility1y', 'sigmaFromMean60d', 'high60d', 'low60d'];
const daily = (days: number, step = 0.01): Array<{ date: string; close: number; adjClose: number; volume: number }> =>
  Array.from({ length: days }, (_, i) => {
    const date = new Date(NOW.getTime() - i * 86_400_000).toISOString().slice(0, 10);
    const price = Math.round((100 + (days - i) * step) * 100) / 100;
    return { date, close: price, adjClose: price, volume: 1000 };
  });

// ===========================================================================
describe('controls', () => {
  test('precedence: file < advanced < nonblank input < env; blank input inherits, advanced and explicit-empty env clear', () => {
    const c = resolveControls({ CONCURRENCY: 2, TICKERS: 'BOTT' }, { CONCURRENCY: 3, TICKERS: 'CLOD' }, { CONCURRENCY: '4', TICKERS: '' }, { CONCURRENCY: '5' });
    expect([c.CONCURRENCY, c.TICKERS]).toEqual(['5', 'CLOD']);
    expect(resolveControls({ CONCURRENCY: 2 }, {}, { CONCURRENCY: '' }).CONCURRENCY).toBe('2');
    expect(resolveControls({ CONCURRENCY: 2 }, {}, { CONCURRENCY: '4' }).CONCURRENCY).toBe('4');
    expect(resolveControls({ TICKERS: 'BOTT' }, { TICKERS: '' }, { TICKERS: '' }).TICKERS).toBe('');
    expect(resolveControls({ TICKERS: 'BOTT' }, {}, {}, { TICKERS: '' }).TICKERS).toBe('');
    expect(resolveControls({ SKIP_YAHOO: true }, {}, {}, { SKIP_YAHOO: 'false' }).SKIP_YAHOO).toBe('false');
  });

  test('brand env aliases: THEMES_<NAME> for every control and HISTORICAL_PAGE_SIZE, plain name wins, same validation', () => {
    const sample: Record<string, string> = { CONCURRENCY: '7', TICKERS: 'BOTT', MAX_RETRIES: '4', HISTORY_RANGE: '5y', SKIP_YAHOO: 'true', TER: '0:1', SEC_UA: 'me test@invalid.test' };
    for (const key of CONTROL_NAMES) {
      const value = sample[key] ?? file[key];
      expect([key, resolveControls(file, {}, {}, { [`THEMES_${key}`]: value })[key]]).toEqual([key, value]);
    }
    expect(resolveControls(file, {}, {}, { HISTORICAL_PAGE_SIZE: '123' }).HISTORY_PAGE_SIZE).toBe('123');
    expect(resolveControls(file, {}, { CONCURRENCY: '4' }, { THEMES_CONCURRENCY: '7' }).CONCURRENCY).toBe('7');
    expect(resolveControls(file, {}, {}, { THEMES_CONCURRENCY: '7', CONCURRENCY: '5' }).CONCURRENCY).toBe('5');
    expect(resolveControls(file, {}, {}, { THEMES_TICKERS: '' }).TICKERS).toBe('');
    expect(resolveControls(file, {}, {}, { THEMES_TICKERS: 'A', TICKERS: '' }).TICKERS).toBe('');
    expect(resolveControls(file, {}, {}, { THEMES_HISTORY_PAGE_SIZE: '9', HISTORICAL_PAGE_SIZE: '8' }).HISTORY_PAGE_SIZE).toBe('9');
    for (const env of [{ THEMES_MAX_RETRIES: '0' }, { THEMES_CONCURRENCY: 'x' }, { HISTORICAL_PAGE_SIZE: '0' }, { THEMES_HISTORY_RANGE: 'forever' }, { THEMES_SEC_UA: 'a\nb' }, { THEMES_TICKERS: 'a\0b' }, { THEMES_VERBOSE: 'maybe' }]) {
      expect(() => resolveControls(file, {}, {}, env)).toThrow();
    }
    expect(readConfig(resolveControls(file, {}, {}, { THEMES_CONCURRENCY: '7', HISTORICAL_PAGE_SIZE: '123' })).concurrency).toBe(7);
  });

  test('strict validation: bad ranges, HISTORY_RANGE, MAX_RETRIES < 1, unknown keys, non-scalars, CR/LF/NUL', () => {
    for (const value of [
      { UNKNOWN: 1 }, { SEC_UA: 'x\nEVIL=yes' }, { SEC_UA: 'x\rfoo' }, { SEC_UA: 'x\0bad' }, { CONCURRENCY: 0 }, { MAX_RETRIES: 0 }, { MAX_RETRIES: -1 },
      { HISTORY_RANGE: '0y' }, { HISTORY_RANGE: 'forever' }, { MAX_FETCHES: 1.5 }, { REQUEST_SLEEP: '-1' }, { VERBOSE: 'maybe' }, { USE_SYSTEM_CA: 'maybe' },
      { AUM: '1:2:3' }, { TER: '5:1' }, { TICKERS: ['BOTT'] }, { TICKERS: {} }, null, [],
    ]) {
      expect(() => resolveControls(value)).toThrow();
      if (value && !Array.isArray(value)) expect(() => resolveControls({}, value)).toThrow();
    }
    expect(() => resolveControls({}, {}, { TICKERS: 'a\nb' })).toThrow();
    expect(() => resolveControls({}, {}, {}, { MAX_RETRIES: '0' })).toThrow();
  });

  test('config file: keys equal CONTROL_NAMES, values are strings, the scheduled path and runtime resolution equal the defaults', async () => {
    expect(Object.keys(file).sort()).toEqual([...CONTROL_NAMES].sort());
    for (const value of Object.values(file)) expect(typeof value).toBe('string');
    expect(resolveControls(file, {}, {}, {})).toEqual(file);
    const config = readConfig(resolveControls(file));
    expect([config.tickers.size, config.maxFetches, config.requestSleepMs, config.concurrency, config.maxRetries, config.historyRange]).toEqual([0, 0, 1000, 2, 3, 'max']);
    expect([config.holdingsPageSize, config.historyPageSize, config.edgarFallback, config.skipYahoo, config.skipThemes]).toEqual([250, 1000, true, false, false]);
    expect((await runtimeControls({ TICKERS: 'BOTT', UNRELATED: 'x' })).TICKERS).toBe('BOTT');
    expect((await runtimeControls({})).CONCURRENCY).toBe('2');
  });
  test('cli flags set their env vars', () => { expect(cliFlags(['-l', '3', '-p', '2']).env).toEqual({ MAX_FETCHES: '3', CONCURRENCY: '2' }); expect(CLI_FLAGS_HELP).toContain('--limit'); expect(CLI_FLAGS_HELP).toContain('for tests'); });
});

describe('controls 2', () => {
  test('ticker lists, AUM presets and ranges, return filters and HISTORY_RANGE casing', () => {
    expect([parseAumRange('micro'), parseAumRange('10M:2B')]).toEqual([{ min: 10e6, max: 300e6 }, { min: 10e6, max: 2e9 }]);
    expect([parseRange('0:0.35', 'TER'), parseRange(':', 'TER')]).toEqual([{ min: 0, max: 0.35 }, undefined]);
    const config = readConfig({ TICKERS: 'bott, clod AUMI', MAX_FETCHES: '3', REQUEST_SLEEP: '1', CONCURRENCY: '2', DIVIDEND_YIELD: '0:5', TOTAL_RETURN_1Y: '-100:100' });
    expect(Array.from(config.tickers)).toEqual(['BOTT', 'CLOD', 'AUMI']);
    expect([config.maxFetches, config.dividendYieldRange, config.totalReturnRanges['1Y']]).toEqual([3, { min: 0, max: 5 }, { min: -100, max: 100 }]);
    expect(readConfig(resolveControls({ HISTORY_RANGE: '5Y' })).historyRange).toBe('5y');
  });

  test('the MAX_FETCHES cursor wraps inside the filtered set and survives a stale cursor', () => {
    const set = ['A', 'B', 'C', 'D'].map((ticker) => ({ ticker }));
    const order = (cursor: string | null) => rotateFromCursor(set, cursor).map((f) => f.ticker);
    expect([order(null), order('B'), order('D'), order('BB'), order('Z')]).toEqual([
      ['A', 'B', 'C', 'D'], ['C', 'D', 'A', 'B'], ['A', 'B', 'C', 'D'], ['C', 'D', 'A', 'B'], ['A', 'B', 'C', 'D'],
    ]);
    expect(rotateFromCursor([], 'A')).toEqual([]);
  });

  test('USE_SYSTEM_CA: auto by default, case-insensitive, restart only on certificate errors', async () => {
    expect(resolveControls(file).USE_SYSTEM_CA).toBe('auto');
    for (const value of ['auto', 'TRUE', 'False']) expect(resolveControls(file, {}, {}, { USE_SYSTEM_CA: value }).USE_SYSTEM_CA).toBe(value);
    const certError = () => Object.assign(new Error('unable to get local issuer certificate'), { code: 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY' });
    expect(isCertError(certError())).toBe(true);
    expect(isCertError(new Error('fetch failed', { cause: certError() }))).toBe(true);
    expect([isCertError(Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' })), isCertError(new HttpError(403))]).toEqual([false, false]);

    console.error = () => {};
    let calls = 0;
    const reexec = (): never => { calls += 1; throw new Error('reexec'); };
    installSystemCa('false', reexec, false);
    installSystemCa('auto', reexec, true);
    expect(globalThis.fetch).toBe(realFetch);
    expect(() => installSystemCa('true', reexec, false)).toThrow('reexec');
    expect(calls).toBe(1);
    globalThis.fetch = (async () => { throw certError(); }) as unknown as typeof fetch;
    installSystemCa('auto', reexec, false);
    await expect(fetch('https://example.invalid/')).rejects.toThrow('reexec');
    expect(calls).toBe(2);
    globalThis.fetch = (async () => { throw Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' }); }) as unknown as typeof fetch;
    installSystemCa('auto', reexec, false);
    await expect(fetch('https://example.invalid/')).rejects.toThrow('ECONNRESET');
    expect(calls).toBe(2);
  });

  test('--help lists every control independent of the cwd and the SEC contact default is the daggerok one', async () => {
    const child = Bun.spawn([process.execPath, path.join(scriptsDir, 'update-data.ts'), '--help'], {
      cwd: tmpdir(), stdout: 'pipe', stderr: 'pipe', env: { NODE_ENV: 'test', PATH: process.env.PATH ?? '', HOME: process.env.HOME ?? '' },
    });
    const help = await new Response(child.stdout).text();
    await child.exited;
    for (const name of CONTROL_NAMES) expect(help).toContain(name);
    expect(help).toContain('HISTORY_RANGE: max or Ny');
    expect(help).toContain('THEMES_<NAME>');
    expect(help).toContain('HISTORICAL_PAGE_SIZE');
    expect(file.SEC_UA).toBe('');
    expect(readConfig({}).secUserAgent).toBe(file.SEC_UA);
    expect(resolveControls(file, { SEC_UA: 'adv' }, { SEC_UA: 'in' }, { SEC_UA: 'protected' }).SEC_UA).toBe('protected');
  });
});

// ===========================================================================
describe('parsing', () => {
  test('catalog: first-party products keep official values, an absent embedded catalog is empty', () => {
    expect(parseThemesCatalog(catalogHtml)).toEqual([{
      ticker: 'BOTT', name: 'Humanoid Robotics ETF', category: 'Thematic', navValue: 42.61, closePriceValue: 42.62, terValue: 0.35,
      fundPage: 'https://themesetfs.com/etfs/bott', factsheet: 'https://themesetfs.com/documents/BOTT.pdf', prospectus: undefined,
    }]);
    expect(parseThemesCatalog('<html><body>no catalog</body></html>')).toEqual([]);
  });

  test('proxied markdown catalog keeps first-party rows only', () => {
    expect(parseThemesCatalogMarkdown(stripProxyPreamble(catalogMarkdown))).toEqual([{
      ticker: 'BOTT', name: 'Humanoid Robotics ETF', category: 'Thematic', navValue: 41.76, closePriceValue: 42.05, terValue: 0.35,
      fundPage: 'https://themesetfs.com/etfs/bott', factsheet: 'https://themesetfs.com/documents/BOTT.pdf', prospectus: 'https://themesetfs.com/documents/BOTT-P.pdf',
    }]);
    expect(parseThemesCatalogMarkdown('no table here')).toEqual([]);
  });

  test('holdings CSV: quoted commas and CR/LF, official fields map to the shared sheet, header-only data is empty', () => {
    expect(parseCsv('a,b\r\n"one, two","say ""hi"""\r\n')).toEqual([['a', 'b'], ['one, two', 'say "hi"']]);
    const parsed = parseThemesHoldingsCsv(holdingsFixture);
    expect([parsed.asOf, parsed.netAssets, parsed.sharesOutstanding, parsed.rows.length]).toEqual(['2026-09-29', 65_732_424, 1_580_000, 2]);
    expect(parsed.rows[0]).toEqual({
      Name: 'Estun, Automation Co Ltd', Ticker: '002747 C2', Identifier: 'BFCCQJ9', Weight: '1.70%', 'Market Value': '$1117198.74', 'Shares Held': '263,600', 'Asset Category': 'Industrials',
    });
    expect(parsed.rows[1]['Asset Category']).toBe('Money Market');
    expect(parseThemesHoldingsCsv('date,security_name\n')).toEqual({ asOf: null, netAssets: null, sharesOutstanding: null, rows: [] });
  });
});

describe('parsing 2', () => {
  test('holdings guard: header-only, renamed weight column, broken weights, a bad weight sum and a halved sheet are rejected', () => {
    const headers = ['Name', 'Ticker', 'Weight'];
    const rows = [{ Name: 'A', Ticker: 'A', Weight: '60%' }, { Name: 'B', Ticker: 'B', Weight: '40%' }];
    expect(holdingsGuard(headers, rows, 2)).toBeNull();
    expect(holdingsGuard(headers, [['A', 'A', '60'], ['B', 'B', '40']], null)).toBeNull();
    expect(holdingsGuard([], [], 0)).toBeNull(); // nothing published before: an empty sheet is honest
    expect(holdingsGuard(headers, [], 505)).toContain('no holdings rows');
    expect(holdingsGuard(['Name', 'Ticker', 'Wt'], rows, 2)).toContain('no weight column');
    expect(holdingsGuard(headers, rows.map((row) => ({ ...row, Weight: '6\u200B0' })), 2)).toContain('numeric weight');
    const allocation = [{ Name: 'Cash&Collateral', Ticker: '-', Weight: '100' }, { Name: 'Equities', Ticker: '-', Weight: '476' }];
    expect(holdingsGuard(headers, allocation, 2)).toContain('outside 50..150');
    expect(holdingsGuard(headers, allocation, 2, ['sum'])).toBeNull();
    expect(holdingsGuard(headers, rows, 5)).toContain('less than half');
  });

  test('Yahoo chart: adjusted closes are rounded, zero volume is kept, a zero dividend is dropped', () => {
    const parsed = parseYahooChart({ chart: { result: [{
      timestamp: [1_704_067_200, 1_704_153_600],
      indicators: { quote: [{ close: [100.004, 110.005], volume: [0, 1234] }], adjclose: [{ adjclose: [100.004, 109.995] }] },
      events: { dividends: { '1704067200': { amount: 0.25 }, '1704153600': { amount: 0 } } },
      meta: { fullExchangeName: 'NYSEArca' },
    }] } });
    expect(parsed.exchange).toBe('NYSEArca');
    expect(parsed.history).toEqual([
      { date: '2024-01-02', close: 110.01, adjClose: 110, volume: 1234, adjCloseRaw: 109.995 },
      { date: '2024-01-01', close: 100, adjClose: 100, volume: 0, adjCloseRaw: 100.004 },
    ]);
    expect(parsed.dividends).toEqual([{ date: '2024-01-01', amount: 0.25 }]);
  });

  test('SEC EDGAR fallback (shared nport-reader): ticker map, N-PORT sheet with empty missing numbers, no derivative identifiers, tickers only for U.S. equities', () => {
    const map = parseSecFundTickers({ fields: ['cik', 'seriesId', 'classId', 'symbol'], data: [[1976322, 'S000081026', 'C000243665', 'BOTT'], [1976322, 'S000081036', 'C000243675', 'CLOD']] });
    expect(map.get('BOTT')).toEqual({ cik: '0001976322', seriesId: 'S000081026', classId: 'C000243665' });
    // real Themes filings carry identifiers as attributes (<isin value=".."/>, <ticker value=".."/>), never as element text
    const xml = `<edgarSubmission><genInfo><seriesName>Themes Humanoid Robotics ETF</seriesName><seriesId>S000081026</seriesId><repPdDate>2026-07-31</repPdDate></genInfo><fundInfo><netAssets>59284899.12</netAssets></fundInfo>
<invstOrSec><name>Teradyne Inc</name><cusip>880770102</cusip><identifiers><isin value="US8807701029"/></identifiers><balance>4000.00000000</balance><curCd>USD</curCd><valUSD>500000.5</valUSD><pctVal>2.5</pctVal><assetCat>EC</assetCat></invstOrSec>
<invstOrSec><name>Estun Automation Co Ltd</name><cusip>N/A</cusip><identifiers><isin value="CNE100000F20"/><ticker value="002747"/></identifiers><balance>265200</balance><curCd>CNY</curCd><valUSD>1160035.08</valUSD><pctVal>1.96</pctVal><assetCat>EC</assetCat></invstOrSec>
<invstOrSec><name>First American Treasury Obligations</name><cusip>000000000</cusip><identifiers><other otherDesc="internal" value="FAT-X"/></identifiers><curCd>USD</curCd><valUSD>12.5</valUSD><assetCat>STIV</assetCat></invstOrSec>
<invstOrSec><name>NASDAQ 100 E-MINI</name><cusip>000000000</cusip><identifiers><other otherDesc="Bloomberg Identifier" value="BBG01VKPGXL9"/></identifiers><curCd>USD</curCd><valUSD>491.74</valUSD><pctVal>0.005</pctVal><assetCat>DE</assetCat><derivativeInfo><futrDeriv derivCat="FUT"><descRefInstrmnt><otherRefInst><identifiers><cusip value="46090E103"/><ticker value="QQQ"/></identifiers></otherRefInst></descRefInstrmnt></futrDeriv></derivativeInfo></invstOrSec></edgarSubmission>`;
    const filing = parseNportFiling(xml);
    expect([filing.seriesId, filing.repPdDate, filing.netAssets, filing.positions.length]).toEqual(['S000081026', '2026-07-31', 59_284_899.12, 4]);
    const sheet = nportHoldingsSheet(filing, nportTickers(filing.positions, parseSecCompanyNames({ 0: { ticker: 'TER', title: 'TERADYNE, INC' } })));
    expect([sheet.asOf, sheet.netAssets, sheet.sharesOutstanding]).toEqual(['2026-07-31', 59_284_899.12, null]);
    expect(sheet.rows[0]).toEqual({ Name: 'Teradyne Inc', Ticker: 'TER', Identifier: '880770102', Weight: '2.5', 'Market Value': '500000.5', 'Shares Held': '4000', 'Asset Category': 'EC' });
    // the CNY line keeps its ISIN and no ticker, the money fund an empty weight (never 0), the future its own id, not QQQ's
    expect(sheet.rows.slice(1).map((row) => [row.Ticker, row.Identifier, row.Weight, row['Shares Held']])).toEqual([['—', 'CNE100000F20', '1.96', '265200'], ['—', 'FAT-X', '', ''], ['—', 'BBG01VKPGXL9', '0.005', '']]);
  });
});

describe('parsing 3', () => {
  test('N-PORT freshness: a report replaces published holdings only when strictly newer; nothing published accepts any report', () => {
    expect(nportIsFresh('2026-07-31', '2026-10-26', 56)).toBe(false); // the daily issuer CSV is newer than any N-PORT
    expect(nportIsFresh('2026-07-31', '2026-07-31', 56)).toBe(false);
    expect(nportIsFresh('2026-07-31', '2026-04-30', 56)).toBe(true);
    expect(nportIsFresh('', '2026-04-30', 56)).toBe(false);
    expect(nportIsFresh('2026-07-31', null, 0)).toBe(true);
    expect(nportIsFresh('2026-07-31', null, 56)).toBe(false); // published rows without a date cannot be compared: keep them
  });

  test('dates: month-name and U.S. CSV dates are the same calendar day in every time zone', () => {
    for (const tz of ['Asia/Tokyo', 'America/Los_Angeles', 'UTC']) {
      process.env.TZ = tz;
      const asOf = ['Oct 24, 2026', 'October 24 2026', '24 Oct 2026', '10/24/2026', '10/24/26', '2026-10-24'].map((raw) => parseThemesHoldingsCsv(holdingsFixture.replace(/2026-09-29/g, raw.includes(',') ? `"${raw}"` : raw)).asOf);
      expect(asOf).toEqual(Array(6).fill('2026-10-24'));
      expect(parseThemesHoldingsCsv(holdingsFixture.replace(/2026-09-29/g, 'not a date')).asOf).toBeNull();
    }
  });

  test('N-PORT issuer names match SEC titles across initials, a leading US and backslash EDGAR suffixes', () => {
    const stock = (name: string, cusip: string) => `<invstOrSec><name>${name}</name><cusip>${cusip}</cusip><balance>1</balance><curCd>USD</curCd><valUSD>1</valUSD><pctVal>1</pctVal><assetCat>EC</assetCat></invstOrSec>`;
    const filing = parseNportFiling(`<edgarSubmission><genInfo><seriesId>S000099999</seriesId></genInfo><invstOrSecs>${stock('US Bancorp', '902973304')}${stock('Bancorp Inc/The', '05969A105')}${stock('CH Robinson Worldwide Inc', '12541W209')}</invstOrSecs></edgarSubmission>`);
    const names = parseSecCompanyNames({ 0: { ticker: 'USB', title: 'US BANCORP \\DE\\' }, 1: { ticker: 'TBBK', title: 'Bancorp, Inc.' }, 2: { ticker: 'CHRW', title: 'C H ROBINSON WORLDWIDE, INC.' } });
    // U.S. Bancorp is not The Bancorp, and C.H. Robinson is one issuer however its initials are spaced
    expect(nportTickers(filing.positions, names)).toEqual(['USB', 'TBBK', 'CHRW']);
  });
});

// ===========================================================================
describe('metrics', () => {
  test('returns are zero, negative or positive without coercing missing prices', () => {
    const history = [
      { date: '2025-01-03', close: 110, adjClose: 110, volume: 1 }, { date: '2025-01-02', close: 100, adjClose: 100, volume: 1 },
      { date: '2024-12-31', close: 100, adjClose: 100, volume: 1 }, { date: '2024-01-02', close: 120, adjClose: 120, volume: 1 },
    ];
    expect([calculateReturn(history, new Date('2025-01-02T00:00:00Z')), calculateReturn(history, new Date('2024-01-02T00:00:00Z'))]).toEqual([10, -8.33]);
    const returns = deriveReturns(history, new Date('2025-01-03T00:00:00Z'));
    expect([returns.ytd, returns.yr1]).toEqual([10, -8.33]);
  });

  test('a young fund never falls back to since-inception: unreachable horizons are null, reachable ones are filled', () => {
    const keys = ['ytd', 'yr1', 'yr3', 'yr5', 'yr10', 'cagr3', 'cagr5', 'cagr10'];
    const young = deriveReturns(daily(200), NOW);
    for (const key of keys) expect(young[key]).toBeNull();
    const four = deriveReturns(daily(365 * 4 + 5), NOW);
    expect([four.yr1, four.yr3, four.cagr3].map((value) => value !== null)).toEqual([true, true, true]);
    expect([four.yr5, four.yr10, four.cagr10]).toEqual([null, null, null]);
    const long = deriveReturns(daily(365 * 11), NOW);
    for (const key of keys) expect(long[key]).not.toBeNull();
    expect(long.yr10).not.toBe(long.yr5);
    const oneYear = deriveReturns(daily(366), NOW);
    expect([oneYear.yr1 !== null, oneYear.yr3, oneYear.yr5, oneYear.yr10]).toEqual([true, null, null, null]);
    const short = daily(40);
    expect(calculateReturn(short, new Date(NOW.getTime() - 43 * 86_400_000))).not.toBeNull();
    expect(calculateReturn(short, new Date(NOW.getTime() - 60 * 86_400_000))).toBeNull();
  });

  test('flat placeholder history gives null returns and a null yield, no dividends give null (never 0)', () => {
    const flat = Array.from({ length: 5 }, (_, i) => ({ date: `2026-09-${String(28 - i).padStart(2, '0')}`, close: 38.34, adjClose: 38.34, volume: 0 }));
    expect([isFlatHistory(flat), isFlatHistory(daily(5))]).toEqual([true, false]);
    for (const value of Object.values(deriveReturns(flat, NOW))) expect(value).toBeNull();
    expect([trailingDividendYield([], 20, NOW), trailingDividendYield([{ date: '2020-01-01', amount: 1 }], 20, NOW), trailingDividendYield([{ date: '2026-09-01', amount: 1 }], 20, NOW)]).toEqual([null, null, 5]);
  });

  test('derived returns do not depend on the machine time zone', () => {
    process.env.TZ = 'UTC';
    const expected = JSON.stringify(deriveReturns(daily(400), NOW));
    for (const tz of ['Pacific/Kiritimati', 'America/Los_Angeles']) {
      process.env.TZ = tz;
      expect(JSON.stringify(deriveReturns(daily(400), NOW))).toBe(expected);
    }
  });
});

describe('metrics 2', () => {
  test('returnsBasis is never empty and ends the metrics with performanceAsOf; every row shares one key set', () => {
    expect(performanceFields('2026-09-30')).toEqual({ returnsBasis: RETURNS_BASIS, performanceAsOf: '2026-09-30' });
    for (const bad of [null, undefined, '', 'Sep 30, 2026', '2026-9-30', 5]) expect(performanceFields(bad).performanceAsOf).toBeNull();
    expect(RETURNS_BASIS.trim().length).toBeGreaterThan(3);
    const metrics = withPerformanceFields({ ytd: 1, returnsBasis: 'old', performanceAsOf: 'x', secYield: null }, '2026-09-30');
    expect(Object.keys(metrics)).toEqual(['ytd', 'secYield', 'returnsBasis', 'performanceAsOf']);
    expect(Object.keys(withPerformanceFields(undefined, null))).toEqual(['returnsBasis', 'performanceAsOf']);
    const row = skeletonEntry({ ticker: 'DRGN', name: 'Dragon', category: 'Thematic', navValue: 20, closePriceValue: 20.1, terValue: 0.5, fundPage: 'https://themesetfs.com/etfs/drgn' }) as any;
    expect(row.dataFile).toBeNull();
    expect(Object.keys(row.metrics).sort()).toEqual(Object.keys(emptyMetrics()).sort());
    for (const key of ['distributionYield', 'dividendYield', 'yield12M', 'secYieldText', 'returnsBasis', 'performanceAsOf']) expect(key in row.metrics).toBe(true);
    expect(row.metrics.returnsBasis).toBe(RETURNS_BASIS);
    expect(Object.values(row.metrics).filter((value) => value === 0)).toEqual([]);
    expect(row.metrics.dividendYieldBasis).toBeNull();
  });

  test('a fund younger than one year (from Yahoo\'s first trade date) publishes no 1y return, though its history reaches the window', async () => {
    const listed = (days: number) => feed([{ t: 'YNG', days }], (url) => {
      if (!/chart\/YNG\?/.test(url)) return null;
      const payload = JSON.parse(chartJson(days));
      payload.chart.result[0].meta.firstTradeDate = payload.chart.result[0].timestamp[0];
      return Response.json(payload);
    });
    const box = repo();
    // 362 days: the oldest close is within the 5-day start tolerance of the 1y window, but the fund is not one year old
    expect(await box.run(listed(362), live)).toBeNull();
    const young = box.json('funds/YNG/meta.json');
    expect([young.metrics.tr1y, young.returns.monthEnd.yr1, young.metrics.ytd === null]).toEqual([null, null, false]);
    expect(await box.run(listed(400), live)).toBeNull();
    expect(box.json('funds/YNG/meta.json').metrics.tr1y).not.toBeNull();
  });

  test('dividendYieldBasis is computed-trailing-12m exactly when dividendYield is a number', () => {
    expect([dividendYieldBasisFor(5), dividendYieldBasisFor(0.12)]).toEqual(['computed-trailing-12m', 'computed-trailing-12m']);
    expect([dividendYieldBasisFor(null), dividendYieldBasisFor(undefined), dividendYieldBasisFor('5')]).toEqual([null, null, null]);
    expect(emptyMetrics().dividendYieldBasis).toBeNull();
  });

  test('distribution frequency: None fallback, explicit Unknown kept, quarterly cadence inferred', () => {
    for (const empty of [null, undefined, '', '  ', '—', '--']) expect(formatDividendFrequency(empty)).toBe('00 - None');
    expect([formatDividendFrequency('Unknown'), formatDividendFrequency('Monthly'), formatDividendFrequency('Quarterly')]).toEqual(['00 - Unknown', '01 - Monthly', '04 - Quarterly']);
    expect(inferDistributionFrequency([{ date: '2025-01-15', amount: 0.1 }, { date: '2025-04-15', amount: 0.1 }, { date: '2025-07-15', amount: 0.1 }], new Date('2025-09-01T00:00:00Z'))).toBe('04 - Quarterly');
  });
});

// ===========================================================================
// Sandbox: main() runs inside a per-test temp dir (cwd) against a mocked fetch
// ===========================================================================
type Row = { t: string; days: number; flat?: boolean; nav?: string };
const htmlCatalog = (rows: Row[]): string => `<script>window.productsData = [\n${rows.map((r) => `{\n ticker: '${r.t}',\n externalLink: false,\n fund: "${r.t} ETF",\n category: "Thematic",\n nav: '${r.nav ?? '20.00'}',\n price: '20.10',\n expense: '0.35',\n product_url: 'https://themesetfs.com/etfs/${r.t.toLowerCase()}'\n}`).join(',\n')}\n];</script>`;
const holdingsCsv = 'date,stock_ticker,cusip,security_name,shares,market_value,weightings,net_assets,shares_outstanding,sector\n2026-10-01,AAA,111,Alpha,10,500,50,1000,100,Tech\n';
const chartJson = (days: number, flat = false, dividend = false): string => {
  const last = Math.floor(Date.now() / 86_400_000) * 86_400;
  const timestamp = Array.from({ length: days }, (_, i) => last - (days - 1 - i) * 86_400);
  const close = timestamp.map((_, i) => (flat ? 38.34 : 20 + i * 0.01));
  const events = Object.fromEntries(timestamp.filter((_, i) => i % 30 === 0 && !flat).map((t) => [String(t), { amount: 0.1 }]));
  // the dividends block asks for the same chart with includePrePost=false: one 0.25 event on the last bar, listing on the first bar
  const dividends = dividend ? { [String(timestamp[timestamp.length - 1])]: { amount: 0.25, date: timestamp[timestamp.length - 1] } } : events;
  const meta = dividend ? { fullExchangeName: 'NYSEArca', dataGranularity: '1d', firstTradeDate: timestamp[0] } : { fullExchangeName: 'NYSEArca' };
  return JSON.stringify({ chart: { result: [{ timestamp, indicators: { quote: [{ close, volume: close.map(() => (flat ? 0 : 5)) }], adjclose: [{ adjclose: close }] }, events: { dividends }, meta }] } });
};
const blocked = (): Response => new Response('Access Denied', { status: 403 });
/** Healthy provider: catalog, one CSV per fund (NOHOLD has none) and a Yahoo chart per fund. */
const feed = (rows: Row[], extra?: (url: string) => Response | null) => (url: string): Response => {
  const extraResponse = extra?.(url);
  if (extraResponse) return extraResponse;
  if (url === 'https://themesetfs.com/etfs') return new Response(htmlCatalog(rows));
  const csvMatch = /Holdings-(\w+)\.csv/.exec(url);
  if (csvMatch) return rows.some((r) => r.t === csvMatch[1]) && csvMatch[1] !== 'NOHOLD' ? new Response(holdingsCsv) : new Response('gone', { status: 404 });
  const chartMatch = /chart\/(\w+)\?/.exec(url);
  // the benchmark block also reads SPY and QQQ once per run: the mock answers them with the first fund's bars
  const row = rows.find((r) => r.t === chartMatch?.[1]) ?? (/^(SPY|QQQ)$/.test(chartMatch?.[1] ?? '') ? rows[0] : undefined);
  return row && row.days > 0 ? new Response(chartJson(row.days, row.flat, url.includes('includePrePost=false'))) : new Response('{}', { status: 404 });
};

function repo(seed: (api: string) => void = () => {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'themes-test-'));
  tempDirs.push(root);
  const api = path.join(root, 'api/themes');
  mkdirSync(api, { recursive: true });
  seed(api);
  const calls: Array<{ url: string; at: number }> = [];
  const logs: string[] = [];
  const warns: string[] = [];
  const read = (rel: string): string => readFileSync(path.join(api, rel), 'utf8');
  const json = (rel: string) => JSON.parse(read(rel));
  const run = async (handler: (url: string) => Response, env: Record<string, string> = {}): Promise<unknown> => {
    globalThis.fetch = (async (input: RequestInfo | URL) => { const url = String(input); calls.push({ url, at: Date.now() }); return handler(url); }) as typeof fetch;
    console.log = (...args: unknown[]) => { logs.push(args.join(' ')); };
    console.warn = (...args: unknown[]) => { warns.push(args.join(' ')); };
    console.error = () => {};
    // proxy pacing waits 3.2 s between starts; skip the real wait unless the test runs its own fake clock
    if (Date.now === realNow) globalThis.setTimeout = ((callback: () => void, ms?: number) => realSetTimeout(callback, ms && ms >= 1000 ? 0 : ms)) as unknown as typeof setTimeout;
    setApiRoot(api);
    resetIssuerState();
    try {
      await main({ REQUEST_SLEEP: '0', SKIP_YAHOO: 'true', EDGAR_FALLBACK: 'false', MAX_RETRIES: '1', USE_SYSTEM_CA: 'false', ...env });
      return null;
    } catch (error) {
      return error;
    } finally {
      setApiRoot();
      Object.assign(console, realConsole);
      if (Date.now === realNow) globalThis.setTimeout = realSetTimeout;
    }
  };
  const files = (): string[] => (readdirSync(api, { recursive: true }) as string[]).filter((f) => statSync(path.join(api, f)).isFile()).sort();
  const backdate = (): void => { for (const f of files()) utimesSync(path.join(api, f), 1_000_000_000, 1_000_000_000); };
  const touched = (): string[] => files().filter((f) => statSync(path.join(api, f)).mtimeMs !== 1_000_000_000_000);
  return { root, api, calls, logs, warns, read, json, run, files, backdate, touched, tickers: (): string[] => json('index.json').funds.map((f: any) => f.ticker) };
}
const live = { SKIP_YAHOO: 'false' };
const seedPublished = (api: string, withHistory = false) => {
  mkdirSync(path.join(api, 'funds/BOTT'), { recursive: true });
  const holdings = { pages: ['001.json'], pageSize: 250, totalRows: 31, asOfDate: '09/30/2026', asOf: '2026-09-30' };
  const history = { pages: ['001.json'], pageSize: 1000, totalRows: 3, asOfDate: 'Sep 29, 2026', asOf: '2026-09-29' };
  writeFileSync(path.join(api, 'funds/BOTT/meta.json'), JSON.stringify({ ticker: 'BOTT', navValue: 40, aumValue: 123, holdings, ...(withHistory ? { history } : {}), source: { holdingsSource: 'official Themes ETFs daily holdings CSV' } }));
  const funds: unknown[] = [{ ticker: 'BOTT', name: 'Humanoid Robotics ETF', category: 'Thematic', navValue: 40, terValue: 0.35, fundPage: 'https://themesetfs.com/etfs/bott', holdings: 31, history: withHistory ? 3 : 0 }];
  if (withHistory) {
    mkdirSync(path.join(api, 'funds/CLOD'), { recursive: true });
    writeFileSync(path.join(api, 'funds/CLOD/meta.json'), JSON.stringify({ ticker: 'CLOD', metrics: { ytd: 1 } }));
    funds.push({ ticker: 'CLOD', name: 'Cloud', category: 'Thematic', metrics: { ytd: 1 }, holdings: 1, history: 1 });
  }
  writeFileSync(path.join(api, 'index.json'), JSON.stringify({ generatedAt: '2026-09-30T00:00:00Z', funds }));
};

describe('pipeline', () => {
  test('young, flat and long funds publish honest nulls; every row has the same metrics keys; a catalog-only fund has dataFile null', async () => {
    const box = repo();
    const error = await box.run(feed([{ t: 'FLT', days: 5, flat: true }, { t: 'NOHOLD', days: 0 }, { t: 'OLD', days: 4300 }, { t: 'YNG', days: 200 }]), live);
    expect(error).toBeNull();
    const by = Object.fromEntries(box.json('index.json').funds.map((f: any) => [f.ticker, f]));
    for (const key of ['ytd', 'tr1y', 'tr3y', 'tr5y', 'tr10y', 'cagr3y', 'cagr5y', 'cagr10y', 'dividendYield', 'yield12M']) expect(by.FLT.metrics[key]).toBeNull();
    for (const key of ['tr1y', 'tr3y', 'tr5y', 'tr10y', 'cagr3y', 'cagr5y', 'cagr10y']) expect(by.YNG.metrics[key]).toBeNull();
    expect(by.YNG.metrics.dividendYield).not.toBeNull();
    expect(by.YNG.metrics.dividendYieldBasis).toBe('computed-trailing-12m');
    for (const row of Object.values(by) as any[]) expect(row.metrics.dividendYieldBasis === null).toBe(row.metrics.dividendYield === null);
    for (const key of ['tr1y', 'tr3y', 'tr5y', 'tr10y', 'cagr10y']) expect(by.OLD.metrics[key]).not.toBeNull();
    expect(by.OLD.metrics.tr10y).not.toBe(by.OLD.metrics.tr5y);
    expect([by.NOHOLD.dataFile, by.OLD.dataFile]).toEqual([null, './funds/OLD/meta.json']);
    const keys = [...Object.keys(emptyMetrics()), ...RANGE_KEYS, ...SWING_KEYS, ...DIVIDEND_KEYS, ...BENCHMARK_KEYS].sort();
    for (const row of Object.values(by) as any[]) {
      expect(Object.keys(row.metrics).sort()).toEqual(keys);
      expect(row.metrics.returnsBasis).toBeTruthy();
      expect(Object.keys(row.metrics).slice(-2)).toEqual(['returnsBasis', 'performanceAsOf']);
      expect(Object.keys(row.metrics).slice(-51, -42)).toEqual(SWING_KEYS);
      expect(Object.keys(row.metrics).slice(-42, -34)).toEqual(DIVIDEND_KEYS);
      expect(Object.keys(row.metrics).slice(-34, -2)).toEqual(BENCHMARK_KEYS);
    }
    // the dividends block: the mocked event of 0.25 on the last bar is the whole trailing sum, nothing else is known
    expect(by.OLD.metrics.dividendRate).toBe(0.25);
    for (const key of DIVIDEND_KEYS.slice(1, 4)) expect(by.OLD.metrics[key]).toBeNull();
    expect([by.OLD.metrics.dividendStreak, by.OLD.metrics.dividendCut10y]).toEqual([null, null]);
    const dividendRequests = box.calls.filter((call) => /chart\/\w+\?.*includePrePost=false/.test(call.url)).map((call) => /chart\/(\w+)\?/.exec(call.url)![1]).sort();
    // one request per fund feeds swing, dividends and benchmark; SPY and QQQ are read once more as the benchmarks
    expect(dividendRequests).toEqual(['FLT', 'OLD', 'QQQ', 'SPY', 'YNG']);
    expect([typeof by.OLD.metrics.athPrice, by.OLD.metrics.athBasis, typeof by.OLD.metrics.volatility1y]).toEqual(['number', expect.stringMatching(/^daily closes since \d{4}-\d{2}-\d{2}$/), 'number']);
    // ranges.json: the mock gives OLD 4300 daily bars ending today, rising 0.01 a day (the clock moves the dates and the calendar months, so both are derived): every window is covered, the highest close of each is the last one; FLT (5 bars) covers nothing, NOHOLD has no data file and so no entry
    const ranges = JSON.parse(box.read('ranges.json'));
    expect([ranges.windows, ranges.counts, Object.keys(ranges.ranges)]).toEqual([['1W', '1M', '1Q', '6M', '1Y', '2Y', '3Y', '5Y', '10Y'], { symbols: 3 }, ['FLT', 'OLD', 'YNG']]);
    const lastDay = new Date(Math.floor(Date.now() / 86_400_000) * 86_400_000).toISOString().slice(0, 10);
    const daysBack = (window: string): number => Math.round((Date.parse(`${lastDay}T00:00:00Z`) - Date.parse(`${priceRangeStart(lastDay, window)}T00:00:00Z`)) / 86_400_000);
    const lastClose = Math.round((20 + 4299 * 0.01) * 100) / 100;
    expect(ranges.ranges.OLD).toEqual({
      asOf: lastDay, close: lastClose, since: new Date(Date.parse(`${lastDay}T00:00:00Z`) - 4299 * 86_400_000).toISOString().slice(0, 10),
      low: ['1W', '1M', '1Q', '6M', '1Y', '2Y', '3Y', '5Y', '10Y'].map((window) => Math.round((lastClose - 0.01 * daysBack(window)) * 100) / 100),
      high: Array(9).fill(lastClose),
    });
    // candles.json from the same chart request: the same 4300 bars; every candle is counted from the last bar by the calendar (D the last three days, W starting on Mondays, M, Q, Y on first days) and the rising 0.01 a day gives low = the close of the first covered day, high = close = the close of the last covered day; ath = the highest close before the previous and before the current month = the close of the day before that month starts
    const candles = JSON.parse(box.read('candles.json'));
    expect([candles.timeframes, candles.counts, Object.keys(candles.candles)]).toEqual([['D', 'W', 'M', 'Q', 'Y'], { symbols: 3 }, ['FLT', 'OLD', 'YNG']]);
    const dayAt = (date: string, shift: number): string => new Date(Date.parse(`${date}T00:00:00Z`) + shift * 86_400_000).toISOString().slice(0, 10);
    const closeOn = (date: string): number => Math.round((lastClose - 0.01 * Math.round((Date.parse(`${lastDay}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86_400_000)) * 100) / 100;
    const sinceDay = dayAt(lastDay, -4299);
    const candleOf = (timeframe: string, start: string): unknown[] => {
      const end = timeframe === 'D' ? start : dayAt(timeframe === 'W' ? start : candlePeriodShift(timeframe, start, 1), timeframe === 'W' ? 6 : -1);
      const last = end > lastDay ? lastDay : end;
      return [start, closeOn(start < sinceDay ? sinceDay : start), closeOn(last), closeOn(last)];
    };
    const periodsOf = (timeframe: string): unknown[] => [-2, -1, 0].map((back) => candleOf(timeframe, timeframe === 'D' ? dayAt(lastDay, back) : back === 0 ? candlePeriodStart(timeframe, lastDay) : timeframe === 'W' ? dayAt(candlePeriodStart('W', lastDay), 7 * back) : candlePeriodShift(timeframe, candlePeriodStart(timeframe, lastDay), back)));
    const monthStart = candlePeriodStart('M', lastDay);
    const athBefore = (start: string): unknown[] => [closeOn(dayAt(start, -1)), dayAt(start, -1)];
    expect(candles.candles.OLD).toEqual({ asOf: lastDay, close: lastClose, since: sinceDay, D: periodsOf('D'), W: periodsOf('W'), M: periodsOf('M'), Q: periodsOf('Q'), Y: periodsOf('Y'), ath: [athBefore(candlePeriodShift('M', monthStart, -1)), athBefore(monthStart)] });
    expect(candles.candles.OLD.W.map((candle: unknown[]) => new Date(`${candle[0]}T00:00:00Z`).getUTCDay())).toEqual([1, 1, 1]);
    expect(box.logs.join('\n')).not.toContain('gmail.com');
  });

  test('returns.monthEnd 3y, 5y and 10y are annualized (CAGR), the metrics keep the cumulative totals, also when retained', async () => {
    const box = repo();
    const rows = [{ t: 'BOTT', days: 4300 }];
    expect(await box.run(feed(rows), { ...live, TICKERS: 'BOTT' })).toBeNull();
    const check = () => {
      const { returns, metrics } = box.json('funds/BOTT/meta.json');
      expect([returns.monthEnd.yr3, returns.monthEnd.yr5, returns.monthEnd.yr10]).toEqual([metrics.cagr3y, metrics.cagr5y, metrics.cagr10y]);
      expect(metrics.tr3y).toBeGreaterThan(metrics.cagr3y);
      return metrics;
    };
    const fresh = check();
    // Yahoo is gone: the retained block must not turn the annualized monthEnd figures into total returns
    expect(await box.run(feed(rows, (url) => (/chart\//.test(url) ? new Response('gone', { status: 404 }) : null)), { ...live, TICKERS: 'BOTT' })).toBeNull();
    const retained = check();
    expect([retained.tr3y, retained.tr5y, retained.tr10y]).toEqual([fresh.tr3y, fresh.tr5y, fresh.tr10y]);
  });

  test('a one-ticker run keeps every other row and file', async () => {
    const rows = ['AAA', 'BBB', 'CCC'].map((t) => ({ t, days: 400 }));
    const box = repo();
    await box.run(feed(rows), live);
    const others = () => JSON.stringify(['BBB', 'CCC'].map((t) => box.read(`funds/${t}/meta.json`)));
    const before = others();
    const seen = box.calls.length;
    expect(await box.run(feed(rows), { ...live, TICKERS: 'AAA' })).toBeNull();
    // the dividend and benchmark chart is requested for the updated fund only, never for an unselected one (plus SPY and QQQ once)
    expect(box.calls.slice(seen).filter((call) => /chart\/\w+\?.*includePrePost=false/.test(call.url)).map((call) => /chart\/(\w+)\?/.exec(call.url)![1])).toEqual(['SPY', 'QQQ', 'AAA']);
    expect(box.tickers()).toEqual(['AAA', 'BBB', 'CCC']);
    expect(others()).toBe(before);
    expect(await box.run(() => blocked(), { TICKERS: 'AAA' })).toBeNull();
    expect(box.tickers()).toEqual(['AAA', 'BBB', 'CCC']);
  });

  test('a rerun with identical upstream data writes nothing', async () => {
    const rows = [{ t: 'OLD', days: 400 }];
    const box = repo();
    await box.run(feed(rows), live);
    box.backdate();
    const before = box.files().map((f) => box.read(f));
    expect(await box.run(feed(rows), live)).toBeNull();
    expect(box.touched()).toEqual([]);
    expect(box.files().map((f) => box.read(f))).toEqual(before);
  });

  test('two runs on the same source data write zero changes even when Yahoo adjusted closes jitter across a cent boundary', async () => {
    const rows = [{ t: 'AAA', days: 3 }];
    // Yahoo float32 noise seen live: AAM SPDV 2024-11-12 came back as 31.544998 and 31.545001 a minute apart
    const jittered = (adjclose: number[]) => feed(rows, (url) => {
      if (!/chart\/AAA\?/.test(url)) return null;
      const payload = JSON.parse(chartJson(3));
      payload.chart.result[0].indicators.adjclose = [{ adjclose }];
      return new Response(JSON.stringify(payload));
    });
    const box = repo();
    expect(await box.run(jittered([23.915001, 24.984999, 25.995001]), live)).toBeNull();
    const first = box.files().map((f) => [f, box.read(f)]);
    expect(await box.run(jittered([23.914998, 24.985002, 25.994999]), live)).toBeNull();
    expect(box.files().map((f) => [f, box.read(f)])).toEqual(first);
    // a real change beyond the noise is still written
    expect(await box.run(jittered([23.9, 24.97, 25.98]), live)).toBeNull();
    expect(box.json('funds/AAA/history/001.json').rows.map((r: any) => r['Adj Close'])).toEqual(['25.98', '24.97', '23.90']);
  });
});

describe('pipeline 2', () => {
  test('direct 403 on the catalog and the CSV falls back to the proxy, which is paced, and publishes fresh data', async () => {
    const clock = fakeClock();
    const box = repo();
    const csv = 'date,stock_ticker,cusip,security_name,shares,market_value,weightings,net_assets,shares_outstanding,sector\n2026-10-01,AAA,111,Alpha Corp,10,500,50,1000,100,Tech\n2026-10-01,BBB,222,Beta Corp,10,500,50,1000,100,Tech\n';
    const error = await box.run((url) => {
      if (url === `${PROXY_PREFIX}https://themesetfs.com/etfs`) return new Response(catalogMarkdown);
      if (url === `${PROXY_PREFIX}https://themesetfs.com/storage/holdings/Holdings-BOTT.csv`) return new Response(`Title: x\n\nMarkdown Content:\n${csv}`);
      return blocked();
    }, { TICKERS: 'BOTT' });
    expect(error).toBeNull();
    const proxied = box.calls.filter((call) => call.url.startsWith(PROXY_PREFIX));
    expect(proxied).toHaveLength(2);
    expect(proxied[1].at - proxied[0].at).toBeGreaterThanOrEqual(PROXY_SLEEP_MS);
    expect(clock.waits).toContain(PROXY_SLEEP_MS);
    expect(box.calls.filter((call) => !call.url.startsWith(PROXY_PREFIX))).toHaveLength(2);
    const meta = box.json('funds/BOTT/meta.json');
    expect([meta.holdings.totalRows, meta.navValue, meta.source.retained]).toEqual([2, 41.76, undefined]);
    expect(meta.source.holdingsSource).toContain('via read-only rendering proxy');
  });

  test('official source completely unavailable keeps the published fund, labeled as retained', async () => {
    const box = repo((api) => seedPublished(api));
    expect(await box.run(() => blocked(), { TICKERS: 'BOTT' })).toBeNull();
    const meta = box.json('funds/BOTT/meta.json');
    expect([meta.holdings.totalRows, meta.aumValue, meta.source.retained.holdings]).toEqual([31, 123, true]);
    expect(meta.source.holdingsSource).toContain('retained');
    expect(box.json('index.json').funds[0].ticker).toBe('BOTT');
    expect(meta.metrics.returnsBasis).toBe(RETURNS_BASIS);
    expect(meta.metrics.performanceAsOf).toBeNull();
    // the index row adds the 52-week range and the swing keys; every other metric is the retained meta's
    expect(Object.fromEntries(Object.entries(box.json('index.json').funds[0].metrics).filter(([key]) => !RANGE_KEYS.includes(key) && !SWING_KEYS.includes(key) && !DIVIDEND_KEYS.includes(key) && !BENCHMARK_KEYS.includes(key)))).toEqual(meta.metrics);
    expect(box.touched().length).toBeGreaterThan(0);
  });

  test('retained history keeps the last Yahoo close date as performanceAsOf, other published rows stay', async () => {
    const box = repo((api) => seedPublished(api, true));
    expect(await box.run(() => blocked(), { TICKERS: 'BOTT' })).toBeNull();
    expect(box.json('funds/BOTT/meta.json').metrics.performanceAsOf).toBe('2026-09-29');
    const funds = box.json('index.json').funds;
    expect([funds[0].metrics.performanceAsOf, funds[1].metrics.ytd, funds[1].metrics.returnsBasis, funds[1].metrics.performanceAsOf]).toEqual(['2026-09-29', 1, RETURNS_BASIS, null]);
  });

  test('a retained run keeps the published display dates and changes only the retained labels; the next one writes nothing (Q34)', async () => {
    const rows = [{ t: 'BOTT', days: 400 }];
    const box = repo();
    expect(await box.run(feed(rows), { ...live, TICKERS: 'BOTT' })).toBeNull();
    const fresh = box.json('funds/BOTT/meta.json');
    // the official CSV is gone, Yahoo still answers: holdings are retained, the history (last close today) is fresh
    const csvDown = feed(rows, (url) => (/Holdings-BOTT\.csv/.test(url) ? new Response('gone', { status: 404 }) : null));
    expect(await box.run(csvDown, { ...live, TICKERS: 'BOTT' })).toBeNull();
    const retained = box.json('funds/BOTT/meta.json');
    expect([retained.source.retained?.holdings, retained.asOfDate, retained.nav.asOfDate, retained.sharesOutstanding.asOfDate]).toEqual([true, 'Oct 1, 2026', 'Oct 1, 2026', 'Oct 1, 2026']);
    const withoutLabels = (meta: any) => ({ ...meta, generatedAt: undefined, aum: { ...meta.aum, source: undefined }, source: { ...meta.source, holdingsSource: undefined, retained: undefined } });
    expect(withoutLabels(retained)).toEqual(withoutLabels(fresh));
    box.backdate();
    box.logs.length = 0;
    expect(await box.run(csvDown, { ...live, TICKERS: 'BOTT' })).toBeNull();
    expect(box.touched()).toEqual([]);
    expect(box.logs.some((line) => /BOTT +unchanged/.test(line))).toBe(true);
  });

  test('a fund that fails the data filter is left untouched: files and index row stay byte-identical', async () => {
    const box = repo();
    await box.run(feed([{ t: 'OLD', days: 400 }]), { ...live, TICKERS: 'OLD' });
    const before = [box.read('funds/OLD/meta.json'), box.read('index.json')];
    expect(await box.run(feed([{ t: 'OLD', days: 400, nav: '25.00' }]), { ...live, TICKERS: 'OLD', TOTAL_RETURN_1Y: '900:1000' })).toBeNull();
    expect([box.read('funds/OLD/meta.json'), box.read('index.json')]).toEqual(before);
  });
});

describe('pipeline 3', () => {
  test('the MAX_FETCHES cursor wraps and a TICKERS run leaves the cursor alone', async () => {
    const rows = ['AAA', 'BBB', 'CCC'].map((t) => ({ t, days: 400 }));
    const box = repo();
    const cursor = (): string | null => { try { return box.json('update-state.json').cursor; } catch { return null; } };
    await box.run(feed(rows), { ...live, MAX_FETCHES: '2' });
    expect(cursor()).toBe('BBB');
    await box.run(feed(rows), { ...live, MAX_FETCHES: '2' });
    expect(cursor()).toBe('AAA');
    await box.run(feed(rows), { ...live, MAX_FETCHES: '2', TICKERS: 'CCC' });
    expect(cursor()).toBe('AAA');
    await box.run(feed(rows), { ...live, MAX_FETCHES: '0', TICKERS: 'CCC' });
    expect(cursor()).toBe('AAA');
  });

  test('every selected fund failing is an error; nothing reachable and nothing published fails loudly', async () => {
    expect(String(await repo().run(feed([{ t: 'NOHOLD', days: 0 }]), live))).toContain('every selected fund failed');
    expect(String(await repo().run(() => blocked(), { TICKERS: 'BOTT' }))).toContain('nothing published to retain');
    const noMeta = repo((api) => writeFileSync(path.join(api, 'index.json'), JSON.stringify({ funds: [{ ticker: 'BOTT', name: 'B', category: 'Thematic', fundPage: 'https://themesetfs.com/etfs/bott' }] })));
    expect(String(await noMeta.run(() => blocked(), { TICKERS: 'BOTT' }))).toContain('nothing could be refreshed');
  });

  test('a fund dropped from the official catalog leaves the feed, a catalog missing many funds removes none', async () => {
    const names = ['AAA', 'BBB', 'CCC', 'DDD', 'EEE', 'FFF', 'GGG', 'HHH', 'III', 'JJJ', 'KKK', 'LLL', 'MMM'];
    const rows = names.map((t) => ({ t, days: 400 }));
    const box = repo();
    await box.run(feed(rows), live);
    // 7 of 13 is still half of the catalog: the other 6 keep their rows and files
    await box.run(feed(rows.slice(0, 7)), live);
    expect(box.tickers()).toEqual(names);
    expect(existsSync(path.join(box.api, 'funds/MMM'))).toBe(true);
    await box.run(feed(rows.slice(0, 12)), live);
    expect(box.tickers()).toEqual(names.slice(0, 12));
    expect(existsSync(path.join(box.api, 'funds/MMM'))).toBe(false);
  });

  test('N-PORT (shared reader): primary_doc.xml from the trust folder, own series only, an older filing never replaces published holdings, a newer one does', async () => {
    // 20 positions of 5% with attribute identifiers: a whole filing that passes the holdings guard against the 31 published rows
    const positions = Array.from({ length: 20 }, (_, i) => `<invstOrSec><name>Nport Corp ${i + 1}</name><cusip>9900000${String(i).padStart(2, '0')}</cusip><identifiers><ticker value="NPC${i + 1}"/></identifiers><balance>1</balance><curCd>USD</curCd><valUSD>50</valUSD><pctVal>5</pctVal><assetCat>EC</assetCat></invstOrSec>`).join('');
    const own = '0000894189-26-027600', other = '0000894189-26-027651';
    const doc = (series: string, asOf: string) => `<edgarSubmission><genInfo><seriesName>Themes Humanoid Robotics ETF</seriesName><seriesId>${series}</seriesId><repPdDate>${asOf}</repPdDate></genInfo><fundInfo><netAssets>1000</netAssets></fundInfo>${positions}</edgarSubmission>`;
    const entry = (accession: string, filed: string, period: string) => `<entry><content><accession-number>${accession}</accession-number><filing-date>${filed}</filing-date><filing-href>https://www.sec.gov/Archives/edgar/data/1976322/${accession.replace(/-/g, '')}/${accession}-index.htm</filing-href><filing-type>NPORT-P</filing-type><period>${period}</period></content></entry>`;
    const sec = (asOf: string) => (url: string): Response | null => {
      if (/Holdings-BOTT\.csv/.test(url)) return new Response('gone', { status: 404 });
      if (url === 'https://www.sec.gov/files/company_tickers_mf.json') return Response.json({ fields: ['cik', 'seriesId', 'classId', 'symbol'], data: [[1976322, 'S000081026', 'C000243665', 'BOTT']] });
      if (url === 'https://www.sec.gov/files/company_tickers.json') return Response.json({});
      if (url.startsWith('https://data.sec.gov/submissions/CIK0001976322.json')) return Response.json({ cik: '1976322', filings: { recent: { form: ['NPORT-P', 'NPORT-P'], accessionNumber: [other, own], filingDate: ['2026-09-28', '2026-09-27'], reportDate: [asOf, asOf] } } });
      if (url.includes('browse-edgar') && url.includes('CIK=S000081026')) return new Response(`<feed>${entry(other, '2026-09-28', asOf)}${entry(own, '2026-09-27', asOf)}</feed>`);
      // the newest candidate names another series of the trust (a Leverage Shares ETF): the identity check skips it
      if (url === `https://www.sec.gov/Archives/edgar/data/1976322/${other.replace(/-/g, '')}/primary_doc.xml`) return new Response(doc('S000097925', asOf));
      if (url === `https://www.sec.gov/Archives/edgar/data/1976322/${own.replace(/-/g, '')}/primary_doc.xml`) return new Response(doc('S000081026', asOf));
      return null;
    };
    const rows = [{ t: 'BOTT', days: 0 }];
    const older = repo((api) => seedPublished(api));
    expect(await older.run(feed(rows, sec('2026-06-30')), { TICKERS: 'BOTT', EDGAR_FALLBACK: 'true' })).toBeNull();
    expect([older.json('funds/BOTT/meta.json').holdings.totalRows, older.json('funds/BOTT/meta.json').source.holdingsSource]).toEqual([31, expect.stringContaining('retained')]);
    const newer = repo((api) => seedPublished(api));
    expect(await newer.run(feed(rows, sec('2026-12-31')), { TICKERS: 'BOTT', EDGAR_FALLBACK: 'true' })).toBeNull();
    const meta = newer.json('funds/BOTT/meta.json');
    expect([meta.holdings.totalRows, meta.holdings.asOf, meta.holdings.source]).toEqual([20, '2026-12-31', `https://www.sec.gov/Archives/edgar/data/1976322/${own.replace(/-/g, '')}/primary_doc.xml`]);
    expect(meta.source.holdingsSource).toContain(`N-PORT-P (Themes ETF Trust, accession ${own}, report period 2026-12-31)`);
    expect(newer.json('funds/BOTT/holdings/001.json').rows[0]).toEqual({ Name: 'Nport Corp 1', Ticker: 'NPC1', Identifier: '990000000', Weight: '5', 'Market Value': '50', 'Shares Held': '1', 'Asset Category': 'EC' });
    // no XSL view and no SEC .txt submission (the Nasdaq Trader symbol directories of the ticker rule are .txt files too)
    expect(newer.calls.filter((call) => /xslForm|sec\.gov\/.*\.txt$/.test(call.url))).toEqual([]);
  });
});

describe('pipeline 4', () => {
  test('holdings that fail the guard keep the fund exactly as published and report it failed', async () => {
    const rows = [{ t: 'AAA', days: 400 }];
    const box = repo();
    expect(await box.run(feed(rows), live)).toBeNull();
    const snapshot = () => box.files().map((f) => [f, box.read(f)]);
    const published = snapshot();
    // a renamed weightings column: the CSV still parses, every Weight becomes '—'
    const renamed = holdingsCsv.replace('weightings', 'weight_pct');
    const error = await box.run(feed(rows, (url) => (/Holdings-AAA\.csv/.test(url) ? new Response(renamed) : null)), { ...live, TICKERS: 'AAA' });
    expect(String(error)).toContain('every selected fund failed');
    expect(snapshot()).toEqual(published);
  });

  test('a closed fund is never fetched or reported failed: its files stay as published, its index row says closed, a rerun writes nothing', async () => {
    const entry = { ticker: 'BBB', closed: '2026-10-01', source: 'https://www.sec.gov/Archives/edgar/data/1/notice.htm' };
    expect(() => closedFund([{ ...entry, closed: 'soon' }], 'BBB')).toThrow('CLOSED_FUNDS');
    expect(closedFund([entry], 'bbb')).toEqual(entry);
    const rows = ['AAA', 'BBB', 'CCC'].map((t) => ({ t, days: 400 }));
    const box = repo();
    expect(await box.run(feed(rows), live)).toBeNull();
    const snapshot = (): Record<string, string> => Object.fromEntries(box.files().map((f) => [f, box.read(f)]));
    const first = snapshot();
    // the guard would reject these holdings: a renamed weightings column
    const broken = feed(rows, (url) => (/Holdings-BBB\.csv/.test(url) ? new Response(holdingsCsv.replace('weightings', 'weight_pct')) : null));
    CLOSED_FUNDS.push(entry);
    try {
      box.calls.length = 0;
      expect(await box.run(broken, { ...live, TICKERS: 'BBB' })).toBeNull();
      expect(box.calls.filter((call) => /bbb/i.test(call.url))).toEqual([]);
      expect(process.exitCode).not.toBe(1);
      expect(box.logs.join('\n')).not.toMatch(/BBB\s+failed/);
      const closed = snapshot();
      for (const name of Object.keys(first)) if (name !== 'index.json') expect([name, closed[name]]).toEqual([name, first[name]]);
      const funds = box.json('index.json').funds;
      expect(funds.map((row: any) => row.ticker)).toEqual(['AAA', 'BBB', 'CCC']);
      expect(funds.find((row: any) => row.ticker === 'BBB')).toMatchObject({ status: 'closed', closedDate: '2026-10-01', closedSource: entry.source, dataFile: './funds/BBB/meta.json' });
      expect(funds.filter((row: any) => row.status === 'closed')).toHaveLength(1);
      expect(await box.run(broken, live)).toBeNull();
      expect(snapshot()).toEqual(closed);
      // the live catalog drops the closed fund: TICKERS still accepts it, its row and files are not pruned
      const dropped = feed(rows.filter((row) => row.t !== 'BBB'));
      expect(await box.run(dropped, { ...live, TICKERS: 'BBB' })).toBeNull();
      expect(await box.run(dropped, live)).toBeNull();
      expect(snapshot()).toEqual(closed);
    } finally {
      CLOSED_FUNDS.splice(CLOSED_FUNDS.indexOf(entry), 1);
    }
  });

  test('a new fund rejected by the guard or answered by no source is failed with a catalog-only row, rebuilt from the live catalog next run', async () => {
    const box = repo();
    expect(await box.run(feed([{ t: 'AAA', days: 400 }]), live)).toBeNull();
    const row = () => box.json('index.json').funds.find((fund: any) => fund.ticker === 'NEW');
    const catalogOnly = () => {
      expect(row()).toMatchObject({ dataFile: null, holdings: 0 });
      expect(Object.keys(row().metrics).sort()).toEqual([...Object.keys(emptyMetrics()), ...RANGE_KEYS, ...SWING_KEYS, ...DIVIDEND_KEYS, ...BENCHMARK_KEYS].sort());
      expect(row().metrics.returnsBasis).toBe(RETURNS_BASIS);
      expect(existsSync(path.join(box.api, 'funds/NEW'))).toBe(false);
      expect(box.logs.some((line) => /NEW\s+failed/.test(line))).toBe(true);
      box.logs.length = 0;
    };
    const guardRejects = (url: string) => (/Holdings-NEW\.csv/.test(url) ? new Response(holdingsCsv.replace('weightings', 'weight_pct')) : null);
    expect(await box.run(feed([{ t: 'AAA', days: 400 }, { t: 'NEW', days: 400 }], guardRejects), live)).toBeNull();
    catalogOnly();
    expect(row().navValue).toBe(20);
    const noSource = (url: string) => (/NEW/.test(url) ? new Response('gone', { status: 404 }) : null);
    expect(await box.run(feed([{ t: 'AAA', days: 400 }, { t: 'NEW', days: 400, nav: '25.00' }], noSource), live)).toBeNull();
    catalogOnly();
    expect(row().navValue).toBe(25);
    expect(await box.run(feed([{ t: 'AAA', days: 400 }, { t: 'NEW', days: 400, nav: '25.00' }]), live)).toBeNull();
    expect(row().dataFile).toBe('./funds/NEW/meta.json');
  });

  test('index comparison ignores run timestamps and key order', () => {
    const first = { generatedAt: '2026-09-29T00:00:00Z', nested: { catalogReadAt: 'a', beta: 2, alpha: 1 } };
    expect(samePublishedContent(first, { generatedAt: '2026-09-30T00:00:00Z', nested: { catalogReadAt: 'b', alpha: 1, beta: 2 } })).toBe(true);
    expect(samePublishedContent(first, { generatedAt: '2026-09-30T00:00:00Z', nested: { alpha: 1, beta: 3 } })).toBe(false);
    // metrics is the exception: a different key order is a change, so old alphabetical files are rewritten once
    expect(samePublishedContent({ metrics: { a: 1, b: 2 } }, { metrics: { b: 2, a: 1 } })).toBe(false);
    expect(samePublishedContent({ metrics: { a: 1, b: 2 } }, { metrics: { a: 1, b: 2 } })).toBe(true);
    expect(stableStringify({ z: 1, a: { b: 2, a: 1 } })).toBe('{\n  "a": {\n    "a": 1,\n    "b": 2\n  },\n  "z": 1\n}\n');
    // metrics keeps its insertion order, the rest of the tree stays sorted
    expect(stableStringify({ row: { metrics: { z: 1, a: 2 }, b: 1, a: 0 } })).toBe('{\n  "row": {\n    "a": 0,\n    "b": 1,\n    "metrics": {\n      "z": 1,\n      "a": 2\n    }\n  }\n}\n');
  });

  test('a HISTORY_RANGE run after a full run keeps the older history and distributions and writes nothing (Q25)', async () => {
    const rows = [{ t: 'AAA', days: 800 }];
    // the published sheet shape: an old day without a Yahoo volume is published as '—' and stays so
    const full = JSON.parse(chartJson(800));
    full.chart.result[0].indicators.quote[0].volume[5] = null;
    const windowed = (days: number) => feed(rows, (url) => {
      if (!/chart\/AAA\?/.test(url)) return null;
      const payload = JSON.parse(JSON.stringify(full));
      const result = payload.chart.result[0];
      result.timestamp = result.timestamp.slice(-days);
      result.indicators.quote[0].close = result.indicators.quote[0].close.slice(-days);
      result.indicators.quote[0].volume = result.indicators.quote[0].volume.slice(-days);
      result.indicators.adjclose[0].adjclose = result.indicators.adjclose[0].adjclose.slice(-days);
      result.events.dividends = Object.fromEntries(Object.entries(result.events.dividends).filter(([at]) => Number(at) >= result.timestamp[0]));
      return Response.json(payload);
    });
    const box = repo();
    expect(await box.run(windowed(800), live)).toBeNull();
    const snapshot = () => box.files().map((f) => [f, box.read(f)]);
    const first = snapshot();
    expect(box.json('funds/AAA/history/001.json').rows.at(-6).Volume).toBe('—');
    expect(await box.run(windowed(300), { ...live, HISTORY_RANGE: '1y' })).toBeNull();
    expect(snapshot()).toEqual(first);
    expect(box.json('funds/AAA/meta.json').history.totalRows).toBe(800);
    expect(box.json('funds/AAA/meta.json').distributions.rows.length).toBe(27);
    // a truncated `max` answer (Yahoo served 2 bars for some funds on 2026-10-29) never shrinks the history either:
    // one that joins the published days keeps them all, one that does not join keeps the fund as published
    expect(await box.run(windowed(2), live)).toBeNull();
    expect(snapshot()).toEqual(first);
    const lone = feed(rows, (url) => {
      if (!/chart\/AAA\?/.test(url)) return null;
      const payload = JSON.parse(JSON.stringify(full));
      const result = payload.chart.result[0];
      result.timestamp = [result.timestamp.at(-1) + 100 * 86_400];
      result.indicators.quote[0].close = result.indicators.quote[0].close.slice(-1);
      result.indicators.quote[0].volume = result.indicators.quote[0].volume.slice(-1);
      result.indicators.adjclose[0].adjclose = result.indicators.adjclose[0].adjclose.slice(-1);
      result.events.dividends = {};
      return Response.json(payload);
    });
    await box.run(lone, live);
    expect(box.json('funds/AAA/meta.json').history.totalRows).toBe(800);
    expect(box.json('funds/AAA/meta.json').distributions.rows.length).toBe(27);
  });
});

describe('pipeline 5', () => {
  test('a relaxed guard still keeps numeric published weights from an all-dash sheet (Q24)', async () => {
    const rows = [{ t: 'AAA', days: 0 }];
    const box = repo();
    expect(await box.run(feed(rows))).toBeNull();
    const snapshot = () => box.files().map((f) => [f, box.read(f)]);
    const first = snapshot();
    const dashes = holdingsCsv.replace(',500,50,', ',500,,');
    HOLDINGS_GUARD_RELAX.AAA = ['numeric', 'sum'];
    try {
      expect(String(await box.run(feed(rows, (url) => (/Holdings-AAA\.csv/.test(url) ? new Response(dashes) : null)), { TICKERS: 'AAA' }))).toContain('every selected fund failed');
    } finally {
      delete HOLDINGS_GUARD_RELAX.AAA;
    }
    expect(snapshot()).toEqual(first);
    expect(box.logs.join('\n')).toContain('no row has a numeric weight, the published sheet had 1');
    expect(holdingsWeightCount(['Name', 'Weight'], [{ Name: 'A', Weight: '—' }, { Name: 'B', Weight: '2.00%' }])).toBe(1);
  });

  test('TICKERS outside the live catalog stops the run before any fund request; a stale catalog-only row is dropped (Q27)', async () => {
    const box = repo();
    expect(await box.run(feed(['AAA', 'BBB', 'CCC', 'DDD', 'EEE'].map((t) => ({ t, days: 0 }))))).toBeNull();
    const index = box.json('index.json');
    index.funds.push(skeletonEntry({ ticker: 'NOPE', name: 'NOPE', category: 'Thematic', navValue: null, closePriceValue: null, terValue: null, fundPage: 'https://themesetfs.com/etfs/nope' }));
    writeFileSync(path.join(box.api, 'index.json'), JSON.stringify(index));
    const snapshot = () => box.files().map((f) => [f, box.read(f)]);
    const before = snapshot();
    // a live catalog of one fund looks truncated: no published fund is dropped, but the stale catalog-only row is
    const truncated = feed([{ t: 'AAA', days: 0 }]);
    box.calls.length = 0;
    expect(String(await box.run(truncated, { TICKERS: 'NOPE' }))).toContain('TICKERS: NOPE not in the Themes ETFs catalog or published feed; nothing was fetched or written');
    expect(box.calls.map((call) => call.url)).toEqual(['https://themesetfs.com/etfs']);
    expect(snapshot()).toEqual(before);
    expect(await box.run(truncated)).toBeNull();
    expect(box.tickers()).toEqual(['AAA', 'BBB', 'CCC', 'DDD', 'EEE']);
  });

  test('NEW FUNDS announces a fund on its first successful publish, a failed new fund as not published yet (Q28)', async () => {
    const box = repo();
    const failing = (...tickers: string[]) => (url: string) => (tickers.some((t) => url.includes(`Holdings-${t}.csv`)) ? new Response('gone', { status: 404 }) : null);
    const lines = () => box.logs.filter((line) => /^NEW FUNDS/.test(line));
    expect(await box.run(feed([{ t: 'AAA', days: 0 }, { t: 'NEWA', days: 0 }], failing('NEWA')))).toBeNull();
    expect(lines()).toEqual([]); // a first run (nothing published before) reports nothing
    process.env.GITHUB_STEP_SUMMARY = path.join(box.root, 'summary.md');
    const three = [{ t: 'AAA', days: 0 }, { t: 'NEWA', days: 0 }, { t: 'NEWB', days: 0 }];
    box.logs.length = 0;
    expect(await box.run(feed(three, failing('NEWB')))).toBeNull();
    expect(lines()).toEqual(['NEW FUNDS: NEWA', 'NEW FUNDS (not published yet): NEWB']);
    expect(readFileSync(path.join(box.root, 'summary.md'), 'utf8')).toContain('### NEW FUNDS\n\nNEW FUNDS: NEWA\nNEW FUNDS (not published yet): NEWB\n');
    box.logs.length = 0;
    expect(await box.run(feed(three, failing('NEWB')))).toBeNull();
    expect(lines()).toEqual([]);
    expect(await box.run(feed(three))).toBeNull();
    expect(lines()).toEqual(['NEW FUNDS: NEWB']);
  });

  test('a chart that does not join is asked once more from the last published day minus 10 days: not joined twice keeps the history and updates the fund', async () => {
    const box = repo();
    expect(await box.run(feed([{ t: 'AAA', days: 30 }]), live)).toBeNull(); // closes 20 + 0.01 a day, the last bar today
    const history = () => box.files().filter((f) => f.startsWith('funds/AAA/history/')).map((f) => [f, box.read(f)]);
    const published = history();
    const meta = box.read('funds/AAA/meta.json');
    const last = Math.floor(Date.now() / 86_400_000) * 86_400;
    const chart = (timestamps: number[]) => {
      const close = timestamps.map((t) => (t === last ? 20.29 : 20.28));
      return Response.json({ chart: { result: [{ timestamp: timestamps, indicators: { quote: [{ close, volume: close.map(() => 5) }], adjclose: [{ adjclose: close }] }, events: {}, meta: { fullExchangeName: 'NYSEArca' } }] } });
    };
    let retry: number[] | null = null;
    const chartUrls: string[] = [];
    const world = feed([{ t: 'AAA', days: 30, nav: '21.00' }], (url) => {
      if (!/chart\/AAA\?/.test(url) || url.includes('includePrePost=false')) return null;
      chartUrls.push(url);
      return chart(url.includes('period1=0&') ? [last + 13 * 86_400] : retry ?? [last + 13 * 86_400]);
    });
    // no overlap twice (Yahoo serves one bar 13 days after the last published day): the history stays byte for byte, the new NAV is published, not failed
    expect(await box.run(world, live)).toBeNull();
    expect(history()).toEqual(published);
    expect(box.read('funds/AAA/meta.json')).not.toBe(meta);
    expect(box.json('funds/AAA/meta.json').navValue).toBe(21);
    expect(chartUrls.some((url) => url.includes(`period1=${last - 10 * 86_400}&`))).toBe(true); // the last published day minus 10 days
    expect(box.warns.filter((line) => line.startsWith('[ chart     ] AAA:'))).toHaveLength(1);
    expect(box.warns[box.warns.length - 1]).toContain('kept the published history');
    expect(process.exitCode ?? 0).toBe(0);

    // the request from 10 days before overlaps the published days: joined, the history grows
    retry = [last - 86_400, last, last + 13 * 86_400];
    expect(await box.run(world, live)).toBeNull();
    expect(box.json('funds/AAA/meta.json').history.totalRows).toBe(31);
    expect(box.warns[box.warns.length - 1]).toContain('joined it');
    expect(process.exitCode ?? 0).toBe(0);
  });
});

// ===========================================================================
describe('network', () => {
  const quiet = { maxRetries: 1, requestSleepMs: 0, verbose: false, fetchTimeoutMs: 40 };

  test('the timeout covers headers and body: a stalled request or body is retried, then fails', async () => {
    globalThis.setTimeout = ((callback: () => void, ms?: number) => realSetTimeout(callback, ms && ms >= 250 ? 0 : ms)) as unknown as typeof setTimeout;
    let calls = 0;
    globalThis.fetch = ((_url: unknown, init?: RequestInit) => {
      calls += 1;
      return new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal!.reason)));
    }) as typeof fetch;
    await expect(fetchWithRetry('https://x.test/a', {}, quiet)).rejects.toBeDefined();
    expect(calls).toBe(2);
    calls = 0;
    globalThis.fetch = ((_url: unknown, init?: RequestInit) => {
      calls += 1;
      const body = new ReadableStream({ start(controller) { init?.signal?.addEventListener('abort', () => controller.error(init.signal!.reason)); } });
      return Promise.resolve(new Response(body));
    }) as typeof fetch;
    await expect(fetchWithRetry('https://x.test/b', {}, quiet, undefined, (response) => response.text())).rejects.toBeDefined();
    expect(calls).toBe(2);
  });

  test('retries are bounded by MAX_RETRIES and a 404 is not retried', async () => {
    globalThis.setTimeout = ((callback: () => void) => realSetTimeout(callback, 0)) as unknown as typeof setTimeout;
    let calls = 0;
    globalThis.fetch = (async () => { calls += 1; return new Response('x', { status: 503 }); }) as unknown as typeof fetch;
    await expect(fetchWithRetry('https://x.test/c', {}, { ...quiet, maxRetries: 2 })).rejects.toBeDefined();
    expect(calls).toBe(3);
    calls = 0;
    globalThis.fetch = (async () => { calls += 1; return new Response('x', { status: 404 }); }) as unknown as typeof fetch;
    await expect(fetchWithRetry('https://x.test/d', {}, { ...quiet, maxRetries: 2 })).rejects.toBeDefined();
    expect(calls).toBe(1);
  });

  test('the proxy never receives the SEC contact and is tried only for 403, 429 and 5xx', async () => {
    const seen: Array<{ url: string; ua: string }> = [];
    globalThis.fetch = (async (url: unknown, init?: RequestInit) => {
      seen.push({ url: String(url), ua: String((init?.headers as Record<string, string>)['User-Agent']) });
      return String(url).startsWith(PROXY_PREFIX) ? new Response('Markdown Content:\nok') : new Response('no', { status: 403 });
    }) as typeof fetch;
    resetIssuerState();
    const config = { ...readConfig({}), maxRetries: 1, requestSleepMs: 0, secUserAgent: 'Test Agent test@invalid.test' };
    const result = await fetchOfficialText('https://themesetfs.com/etfs', config, async () => {}, async () => {}, () => true);
    expect(result.via).toBe('proxy');
    expect(seen.filter((call) => call.url.startsWith(PROXY_PREFIX))).toHaveLength(1);
    for (const call of seen) expect(call.ua).not.toContain('@');
    for (const status of [403, 429, 500, 503]) expect(proxyEligible(new HttpError(status))).toBe(true);
    for (const status of [400, 404]) expect(proxyEligible(new HttpError(status))).toBe(false);
    expect(retainedLabel('official CSV')).toBe(retainedLabel(retainedLabel('official CSV')));
  });
});

describe('network 2', () => {
  test('request lanes pace independently, the proxy gate serializes every start', async () => {
    const clock = fakeClock();
    const gate = createRequestGate(2, 20);
    await Promise.all([gate(), gate(), gate()]);
    expect(clock.waits).toEqual([20]);
    clock.waits.length = 0;
    expect(PROXY_SLEEP_MS).toBe(3200);
    const proxyGate = createProxyGate(PROXY_SLEEP_MS);
    const starts: number[] = [];
    await Promise.all([1, 2, 3].map(async () => { await proxyGate(); starts.push(clock.now()); }));
    expect(clock.waits).toEqual([PROXY_SLEEP_MS, PROXY_SLEEP_MS]);
    expect(starts.length).toBe(3);
  });

  test('workers really run in parallel: in-flight peak is 1 at CONCURRENCY=1 and N at N', async () => {
    const rows = ['AAA', 'BBB', 'CCC', 'DDD'].map((t) => ({ t, days: 30 }));
    const peakFor = async (concurrency: number): Promise<number> => {
      let inFlight = 0, peak = 0;
      const box = repo();
      globalThis.fetch = realFetch;
      const handler = feed(rows);
      const slow = async (url: string): Promise<Response> => {
        if (!/Holdings-/.test(url)) return handler(url);
        inFlight += 1; peak = Math.max(peak, inFlight);
        await new Promise((resolve) => realSetTimeout(resolve, 60));
        inFlight -= 1;
        return handler(url);
      };
      setApiRoot(box.api);
      globalThis.fetch = (async (input: RequestInfo | URL) => slow(String(input))) as typeof fetch;
      console.log = console.warn = console.error = () => {};
      try { resetIssuerState(); await main({ REQUEST_SLEEP: '0', EDGAR_FALLBACK: 'false', MAX_RETRIES: '1', SKIP_YAHOO: 'true', USE_SYSTEM_CA: 'false', CONCURRENCY: String(concurrency) }); }
      finally { setApiRoot(); Object.assign(console, realConsole); }
      return peak;
    };
    expect(await peakFor(1)).toBe(1);
    expect(await peakFor(4)).toBe(4);
  });

  test('HISTORY_RANGE reaches the Yahoo request as explicit period1/period2', async () => {
    const now = new Date('2026-06-15T00:00:00Z');
    expect(yahooChartUrl('bott', 'max', now)).toContain('period1=0&period2=9999999999');
    const url = yahooChartUrl('BOTT', '3y', now);
    expect(url).toContain(`period1=${Math.floor(new Date('2023-06-15T00:00:00Z').getTime() / 1000)}`);
    expect(url).toContain(`period2=${Math.floor(now.getTime() / 1000)}`);
    const box = repo();
    await box.run(feed([{ t: 'AAA', days: 30 }]), { ...live, HISTORY_RANGE: '5y' });
    const request = new URL(box.calls.find((call) => /chart\/AAA/.test(call.url))!.url);
    const [period1, period2] = [Number(request.searchParams.get('period1')), Number(request.searchParams.get('period2'))];
    expect(period1).toBeGreaterThan(0);
    expect(Math.round((period2 - period1) / 86_400 / 365.25)).toBe(5);
  });
});
