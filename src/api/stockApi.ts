/**
 * Robust fetch utility that tries multiple proxies if one fails.
 * Yahoo Finance is often aggressive with blocking, so fallbacks are essential.
 */
const PROXIES = [
  (url: string) => `https://corsproxy.io/?${encodeURIComponent(url)}`,
  (url: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
  (url: string) => `https://cors-anywhere.herokuapp.com/${url}`, // Often needs manual activation, but good as last resort
];

async function fetchWithFallback(targetUrl: string): Promise<any> {
  let lastError: Error | null = null;

  // Try each proxy in order
  for (const proxyFn of PROXIES) {
    try {
      const url = proxyFn(targetUrl);
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json',
        }
      });
      
      if (response.ok) {
        return await response.json();
      }
      
      if (response.status === 403 || response.status === 429) {
        console.warn(`Proxy ${url} blocked or rate-limited. Trying next...`);
        continue;
      }
    } catch (err: any) {
      lastError = err;
      continue;
    }
  }

  throw lastError || new Error(`Failed to fetch data from all proxies for ${targetUrl}`);
}

const BASE_URL = 'https://query2.finance.yahoo.com/v8/finance/chart';
const SUMMARY_URL = 'https://query2.finance.yahoo.com/v10/finance/quoteSummary';

export interface StockQuote {
  c: number;   // Current price
  pc: number;  // Previous close
  dp: number;  // Percent change
  name: string;
  ticker: string;
  volume: number;
  high52: number;
  low52: number;
}

export interface StockCandle {
  c: (number | null)[];  // Close prices
  t: number[];           // Timestamps
  s: string;             // Status
}

export interface DetailedMetrics {
  peRatio: number | null;
  forwardPE: number | null;
  pegRatio: number | null;
  priceToBook: number | null;
  priceToSales: number | null;
  epsTTM: number | null;
  epsGrowthYoY: number | null;
  marketCap: number | null;
  enterpriseValue: number | null;
  dividendYield: number | null;
  payoutRatio: number | null;
  debtToEquity: number | null;
  currentRatio: number | null;
  revenueGrowthYoY: number | null;
  profitMargin: number | null;
  beta: number | null;
  avgVolume: number | null;
  shortFloatPercent: number | null;
  netAssets: number | null;
  expenseRatio: number | null;
  numberOfHoldings: number | null;
  distributionYield: number | null;
  recentHeadlines: string[];
}

export const stockApi = {
  async getQuoteAndProfile(symbol: string): Promise<StockQuote> {
    const data = await fetchWithFallback(`${BASE_URL}/${symbol}?interval=1d&range=1d`);
    const result = data.chart?.result?.[0];

    if (!result) {
      throw new Error(`Invalid ticker symbol: ${symbol}`);
    }

    const meta = result.meta;
    const currentPrice = meta.regularMarketPrice || 0;
    const previousClose = meta.chartPreviousClose || meta.previousClose || currentPrice;

    let dp = 0;
    if (previousClose > 0) {
      dp = ((currentPrice - previousClose) / previousClose) * 100;
    }

    return {
      c: currentPrice,
      pc: previousClose,
      dp,
      name: meta.shortName || meta.longName || symbol,
      ticker: meta.symbol || symbol,
      volume: meta.regularMarketVolume || 0,
      high52: meta.fiftyTwoWeekHigh || currentPrice,
      low52: meta.fiftyTwoWeekLow || currentPrice,
    };
  },

  async getHistoricalData(symbol: string, rangeStr: string): Promise<StockCandle> {
    const { interval, range } = this._getRangeParams(rangeStr);
    try {
      const data = await fetchWithFallback(`${BASE_URL}/${symbol}?interval=${interval}&range=${range}`);
      const result = data.chart?.result?.[0];

      if (!result || !result.timestamp || !result.indicators?.quote?.[0]?.close) {
        return { c: [], t: [], s: 'no_data' };
      }

      return {
        t: result.timestamp,
        c: result.indicators.quote[0].close,
        s: 'ok',
      };
    } catch {
      return { c: [], t: [], s: 'error' };
    }
  },

  async getDetailedMetrics(symbol: string): Promise<DetailedMetrics> {
    const modules = [
      'summaryDetail',
      'financialData',
      'defaultKeyStatistics',
      'earningsTrend',
      'assetProfile',
    ].join(',');

    const empty: DetailedMetrics = {
      peRatio: null, forwardPE: null, pegRatio: null, priceToBook: null, priceToSales: null,
      epsTTM: null, epsGrowthYoY: null,
      marketCap: null, enterpriseValue: null,
      dividendYield: null, payoutRatio: null,
      debtToEquity: null, currentRatio: null,
      revenueGrowthYoY: null, profitMargin: null,
      beta: null, avgVolume: null, shortFloatPercent: null,
      netAssets: null, expenseRatio: null, numberOfHoldings: null, distributionYield: null,
      recentHeadlines: [],
    };

    try {
      const data = await fetchWithFallback(`${SUMMARY_URL}/${symbol}?modules=${modules}`);
      const r = data.quoteSummary?.result?.[0];
      if (!r) return empty;

      const sd = r.summaryDetail || {};
      const fd = r.financialData || {};
      const ks = r.defaultKeyStatistics || {};

      const safeRaw = (obj: any, key: string): number | null => {
        const v = obj[key];
        if (v === null || v === undefined) return null;
        if (typeof v === 'number') return v;
        if (typeof v === 'object' && typeof v.raw === 'number') return v.raw;
        return null;
      };

      return {
        peRatio: safeRaw(sd, 'trailingPE'),
        forwardPE: safeRaw(sd, 'forwardPE'),
        pegRatio: safeRaw(ks, 'pegRatio'),
        priceToBook: safeRaw(ks, 'priceToBook'),
        priceToSales: safeRaw(ks, 'priceToSalesTrailing12Months'),
        epsTTM: safeRaw(ks, 'trailingEps'),
        epsGrowthYoY: safeRaw(ks, 'earningsQuarterlyGrowth'),
        marketCap: safeRaw(sd, 'marketCap'),
        enterpriseValue: safeRaw(ks, 'enterpriseValue'),
        dividendYield: safeRaw(sd, 'dividendYield'),
        payoutRatio: safeRaw(sd, 'payoutRatio'),
        debtToEquity: safeRaw(fd, 'debtToEquity'),
        currentRatio: safeRaw(fd, 'currentRatio'),
        revenueGrowthYoY: safeRaw(fd, 'revenueGrowth'),
        profitMargin: safeRaw(fd, 'profitMargins'),
        beta: safeRaw(sd, 'beta'),
        avgVolume: safeRaw(sd, 'averageVolume'),
        shortFloatPercent: safeRaw(ks, 'shortPercentOfFloat'),
        netAssets: safeRaw(ks, 'totalAssets'),
        expenseRatio: safeRaw(ks, 'annualReportExpenseRatio'),
        numberOfHoldings: null,
        distributionYield: safeRaw(sd, 'yield'),
        recentHeadlines: [],
      };
    } catch {
      return empty;
    }
  },

  _getRangeParams(rangeStr: string): { interval: string; range: string } {
    switch (rangeStr) {
      case '1D': return { interval: '5m', range: '1d' };
      case '5D': return { interval: '15m', range: '5d' };
      case '1M': return { interval: '1d', range: '1mo' };
      case '3M': return { interval: '1d', range: '3mo' };
      case '6M': return { interval: '1d', range: '6mo' };
      case '1Y': return { interval: '1wk', range: '1y' };
      default:   return { interval: '1d', range: '1mo' };
    }
  },
};
