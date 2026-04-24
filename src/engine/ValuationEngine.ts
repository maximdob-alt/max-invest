export interface PriceMetrics {
  currentPrice: number;
  previousClose: number;
  high52: number;
  low52: number;
  volume: number;
}

export interface ValuationResult {
  status: 'Undervalued' | 'Overvalued' | 'Fair Value';
  confidenceScore: number; // 0 to 100
  explanation: string;
}

export class ValuationEngine {
  /**
   * Analyzes an asset's price metrics relative to its 52-week range and volume.
   */
  static analyze(ticker: string, metrics: PriceMetrics): ValuationResult {
    let score = 50; // Base score
    const factors: string[] = [];

    // 52-Week Range Position
    const range = metrics.high52 - metrics.low52;
    
    // Check if within 5% of High or Low
    const fivePercentOfHigh = metrics.high52 * 0.05;
    const fivePercentOfLow = metrics.low52 * 0.05;

    if (metrics.currentPrice >= (metrics.high52 - fivePercentOfHigh)) {
      score -= 20;
      factors.push(`${ticker} is trading within 5% of its 52-week high ($${metrics.high52.toFixed(2)}). This suggests strong recent momentum but could indicate it is technically overbought.`);
    } else if (metrics.currentPrice <= (metrics.low52 + fivePercentOfLow)) {
      score += 20;
      factors.push(`${ticker} is trading within 5% of its 52-week low ($${metrics.low52.toFixed(2)}). This may represent it being undervalued relative to its recent historical range.`);
    } else {
      let positionPct = 50;
      if (range > 0) {
        positionPct = ((metrics.currentPrice - metrics.low52) / range) * 100;
      }
      factors.push(`The price sits at ${positionPct.toFixed(1)}% of its 52-week range, representing a moderate, fair-value consolidation zone.`);
    }

    // Recent Momentum (Daily Change)
    const dailyChange = metrics.previousClose > 0 ? ((metrics.currentPrice - metrics.previousClose) / metrics.previousClose) * 100 : 0;
    if (dailyChange < -3) {
      score += 10;
      factors.push(`A sharp recent drop (${dailyChange.toFixed(2)}% today) may present a short-term oversold opportunity.`);
    } else if (dailyChange > 3) {
      score -= 10;
      factors.push(`A rapid surge (${dailyChange.toFixed(2)}% today) might be pushing the asset into a short-term premium.`);
    }

    // Volume context
    if (metrics.volume > 0) {
      factors.push(`Today's trading volume stands at ${metrics.volume.toLocaleString()}.`);
    }

    // Determine status
    let status: ValuationResult['status'] = 'Fair Value';
    if (score > 60) status = 'Undervalued';
    if (score < 40) status = 'Overvalued';

    let confidenceScore = 50 + Math.abs(score - 50) * 1.5;
    if (confidenceScore > 95) confidenceScore = 95;

    const summaryMap = {
      'Undervalued': `Based on technical price action and range analysis, ${ticker} appears potentially undervalued.`,
      'Overvalued': `Our models indicate that ${ticker} is currently stretching into overvalued territory relative to its historical range.`,
      'Fair Value': `${ticker} is trading in a neutral zone, representing fair technical value.`
    };

    const explanation = `
      ${summaryMap[status]}
      
      Technical Observations:
      ${factors.map(f => `- ${f}`).join('\n')}
      
      Note: This is a purely technical observation based on 52-week price channels and momentum. It is not financial advice. Insufficient data for fundamental valuation.
    `.trim().replace(/^ +/gm, '');

    return {
      status,
      confidenceScore: Math.round(confidenceScore),
      explanation
    };
  }
}
