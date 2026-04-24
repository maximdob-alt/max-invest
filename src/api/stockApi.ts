const BASE_URL = 'https://corsproxy.io/?https://query1.finance.yahoo.com/v8/finance/chart';

export interface StockQuote {
  c: number; // Current price
  pc: number; // Previous close
  dp: number; // Percent change
  name: string; // Company name
  ticker: string; // Symbol
  volume: number;
  high52: number;
  low52: number;
}

export interface StockCandle {
  c: number[]; // Close prices
  t: number[]; // Timestamps
  s: string; // Status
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
      dp: dp,
      name: meta.shortName || meta.longName || symbol,
      ticker: meta.symbol || symbol,
      volume: meta.regularMarketVolume || 0,
      high52: meta.fiftyTwoWeekHigh || currentPrice,
      low52: meta.fiftyTwoWeekLow || currentPrice
    };
  },

  /**
   * Fetches historical candle data for charting.
   */
  async getHistoricalData(symbol: string, rangeStr: string): Promise<StockCandle> {
    // Map our UI ranges to Yahoo Finance range/interval combinations
    let interval = '1d';
    let range = '1mo';

    switch (rangeStr) {
      case '1D': interval = '5m'; range = '1d'; break;
      case '5D': interval = '15m'; range = '5d'; break;
      case '1M': interval = '1d'; range = '1mo'; break;
      case '3M': interval = '1d'; range = '3mo'; break;
      case '6M': interval = '1d'; range = '6mo'; break;
      case '1Y': interval = '1wk'; range = '1y'; break;
    }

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
      s: 'ok'
    };
  }
};
