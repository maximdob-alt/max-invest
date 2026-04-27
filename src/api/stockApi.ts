const BASE_URL = 'https://corsproxy.io/?https://query1.finance.yahoo.com/v8/finance/chart';
const SUMMARY_URL = 'https://corsproxy.io/?https://query2.finance.yahoo.com/v10/finance/quoteSummary';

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
  // Valuation
  peRatio: number | null;
  forwardPE: number | null;
  pegRatio: number | null;
  priceToBook: number | null;
  priceToSales: number | null;

  // Earnings
  epsTTM: number | null;
  epsGrowthYoY: number | null;   // as a decimal e.g. 0.12 = 12%

  // Company size
  marketCap: number | null;
  enterpriseValue: number | null;

  // Dividends
  dividendYield: number | null;  // as decimal e.g. 0.015 = 1.5%
  payoutRatio: number | null;

  // Health
  debtToEquity: number | null;
  currentRatio: number | null;

  // Growth
  revenueGrowthYoY: number | null;  // as decimal
  profitMargin: number | null;       // as decimal

  // Risk / Trading
  beta: number | null;
  avgVolume: number | null;
  shortFloatPercent: number | null;  // as decimal

  // ETF-specific
  netAssets: number | null;
  expenseRatio: number | null;   // as decimal
  numberOfHoldings: number | null;
  distributionYield: number | null;  // as decimal

  // Sentiment proxy
  recentHeadlines: string[];
}

export const stockApi = {
  /**
   * Fetches the current quote and basic profile info using a minimal 1d range.
   */
  async getQuoteAndProfile(symbol: string): Promise<StockQuote> {
    const response = await fetch(`${BASE_URL}/${symbol}?interval=1d&range=1d`);
    if (!response.ok) {
      throw new Error(`Failed to fetch data for ${symbol}`);
    }
    const data = await response.json();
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

  /**
   * Fetches historical candle data for charting.
   */
  async getHistoricalData(symbol: string, rangeStr: string): Promise<StockCandle> {
    const { interval, range } = this._getRangeParams(rangeStr);

    const response = await fetch(`${BASE_URL}/${symbol}?interval=${interval}&range=${range}`);
    if (!response.ok) {
      throw new Error(`Failed to fetch historical data for ${symbol}`);
    }
    const data = await response.json();
    const result = data.chart?.result?.[0];

    if (!result || !result.timestamp || !result.indicators?.quote?.[0]?.close) {
      return { c: [], t: [], s: 'no_data' };
    }

    return {
      t: result.timestamp,
      c: result.indicators.quote[0].close,
      s: 'ok',
    };
  },

  /**
   * Fetches detailed fundamental and trading metrics from quoteSummary endpoint.
   * Returns nulls for any field that isn't available.
   */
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
      const url = `${SUMMARY_URL}/${symbol}?modules=${modules}&crumb=`;
      const response = await fetch(url);
      if (!response.ok) return empty;

      const data = await response.json();
      const r = data.quoteSummary?.result?.[0];
      if (!r) return empty;

      const sd = r.summaryDetail || {};
      const fd = r.financialData || {};
      const ks = r.defaultKeyStatistics || {};

      const safeRaw = (obj: Record<string, unknown>, key: string): number | null => {
        const v = (obj[key] as { raw?: number } | number | null | undefined);
        if (v === null || v === undefined) return null;
        if (typeof v === 'number') return v;
        if (typeof v === 'object' && v !== null && typeof (v as {raw?: number}).raw === 'number') return (v as {raw: number}).raw;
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

        // ETF-specific — will be null for stocks
        netAssets: safeRaw(ks, 'totalAssets'),
        expenseRatio: safeRaw(ks, 'annualReportExpenseRatio'),
        numberOfHoldings: null,  // Not available from quoteSummary without etfHoldings module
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
