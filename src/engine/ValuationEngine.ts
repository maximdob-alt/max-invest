import type { DetailedMetrics } from '../api/stockApi';

export interface PriceMetrics {
  currentPrice: number;
  previousClose: number;
  high52: number;
  low52: number;
  volume: number;
}

export interface ValuationComponent {
  name: string;
  label: string;
  score: number;           // 0–100
  rawValue: string;        // Human-readable raw value
  isProxy: boolean;        // true if we fell back to a proxy instead of real data
  explanation: string;
}

export interface ModelInputs {
  currentPrice: number;
  high52: number;
  low52: number;
  peRatio: number | null;
  forwardPE: number | null;
  epsTTM: number | null;
  epsGrowthYoY: number | null;
  revenueGrowthYoY: number | null;
  volume: number;
  avgVolume: number | null;
  beta: number | null;
  marketCap: number | null;
  dividendYield: number | null;
  sentimentScore: number;
  sentimentSource: 'headlines' | 'proxy';
}

export interface ValuationResult {
  verdict: 'Undervalued' | 'Fairly Valued' | 'Overvalued';
  /** Legacy alias for backward compat */
  status: 'Undervalued' | 'Fairly Valued' | 'Overvalued' | 'Fair Value';
  compositeScore: number;    // 0–100
  confidence: number;        // 0–100
  confidenceScore: number;   // Legacy alias
  momentumScore: number;
  valueScore: number;
  growthScore: number;
  sentimentScore: number;
  components: ValuationComponent[];
  plainEnglishExplanation: string;
  modelInputs: ModelInputs;
  /** Legacy plain-text for backward compat */
  explanation: string;
  dataQuality: 'high' | 'medium' | 'low';  // based on how many real data points
}

// ---------- Sentiment scoring ----------

const POSITIVE_WORDS = [
  'beat', 'beats', 'record', 'surge', 'surged', 'rally', 'rallied', 'gain', 'gains',
  'growth', 'grew', 'strong', 'upgrade', 'upgraded', 'buy', 'outperform', 'profit',
  'revenue', 'exceeded', 'exceed', 'raised', 'raise', 'positive', 'optimistic',
  'momentum', 'breakout', 'bullish', 'expansion', 'dividend', 'acquisition',
];
const NEGATIVE_WORDS = [
  'miss', 'missed', 'loss', 'losses', 'decline', 'declined', 'fell', 'fall', 'drop',
  'dropped', 'downgrade', 'downgraded', 'sell', 'underperform', 'weak', 'cut',
  'cuts', 'concern', 'risk', 'risks', 'lawsuit', 'layoff', 'layoffs', 'bearish',
  'recession', 'warning', 'guidance', 'lowered', 'shortage', 'fraud', 'probe',
];

function scoreSentiment(headlines: string[]): number {
  if (!headlines || headlines.length === 0) return 50; // neutral proxy

  let score = 50;
  let weight = 0;
  headlines.forEach((headline) => {
    const lower = headline.toLowerCase();
    const pos = POSITIVE_WORDS.filter((w) => lower.includes(w)).length;
    const neg = NEGATIVE_WORDS.filter((w) => lower.includes(w)).length;
    score += (pos - neg) * 5;
    weight += pos + neg;
  });

  // Normalize
  if (weight > 0) {
    score = Math.min(100, Math.max(0, score));
  }
  return Math.round(score);
}

// ---------- Component scorers ----------

function scoreValue(
  pe: number | null,
  forwardPE: number | null,
  priceVsRange: number,
): { score: number; isProxy: boolean; rawValue: string; explanation: string } {
  const usedPE = pe ?? forwardPE;

  if (usedPE !== null && usedPE > 0) {
    let score: number;
    if (usedPE < 15) score = 100;
    else if (usedPE < 25) score = Math.round(100 - ((usedPE - 15) / 10) * 40); // 60–100
    else if (usedPE < 40) score = Math.round(60 - ((usedPE - 25) / 15) * 30);  // 30–60
    else score = 10;

    const label = pe !== null ? `P/E ${pe.toFixed(1)}` : `Forward P/E ${forwardPE!.toFixed(1)} (proxy)`;
    return {
      score,
      isProxy: pe === null,
      rawValue: label,
      explanation:
        usedPE < 15
          ? `A P/E of ${usedPE.toFixed(1)} is below 15 — historically considered value territory.`
          : usedPE < 25
          ? `A P/E of ${usedPE.toFixed(1)} is moderate — within the broad market's average range.`
          : usedPE < 40
          ? `A P/E of ${usedPE.toFixed(1)} is elevated, suggesting the market is pricing in significant growth.`
          : `A P/E of ${usedPE.toFixed(1)} is very high — the stock carries a substantial growth premium.`,
    };
  }

  // Fallback: use 52-week range position (inverted — near 52w low = value)
  const score = Math.round(100 - priceVsRange);
  return {
    score: Math.min(100, Math.max(0, score)),
    isProxy: true,
    rawValue: `${priceVsRange.toFixed(1)}% of 52w range (P/E unavailable)`,
    explanation: `No P/E data available. Using 52-week range position as a value proxy — near the low suggests potential value.`,
  };
}

function scoreMomentum(
  currentPrice: number,
  high52: number,
  low52: number,
): { score: number; rawValue: string; explanation: string } {
  const range = high52 - low52;
  if (range <= 0) {
    return { score: 50, rawValue: 'N/A', explanation: '52-week range data is insufficient to compute momentum.' };
  }
  const M = (100 * (currentPrice - low52)) / range;
  const capped = Math.min(100, Math.max(0, M));
  return {
    score: Math.round(capped),
    rawValue: `${capped.toFixed(1)}% of 52w range ($${low52.toFixed(2)} – $${high52.toFixed(2)})`,
    explanation:
      capped > 75
        ? `Price is near the 52-week high, indicating strong upward momentum but potential overbought conditions.`
        : capped < 25
        ? `Price is near the 52-week low, suggesting the stock has pulled back significantly — possible oversold.`
        : `Price sits in the middle of its 52-week range, indicating balanced momentum.`,
  };
}

function scoreGrowth(
  epsGrowth: number | null,
  revenueGrowth: number | null,
  volume: number,
  avgVolume: number | null,
): { score: number; isProxy: boolean; rawValue: string; explanation: string } {
  // Prefer EPS growth, then revenue growth, then volume proxy
  const growth = epsGrowth ?? revenueGrowth;

  if (growth !== null) {
    // Map growth to 0–100: -50%+ = 0, 0% = 40, +30% = 100
    const pct = growth * 100;
    let score: number;
    if (pct >= 30) score = 100;
    else if (pct >= 0) score = Math.round(40 + (pct / 30) * 60);
    else if (pct >= -50) score = Math.round(40 + (pct / 50) * 40);
    else score = 0;

    const label = epsGrowth !== null ? `EPS growth ${(epsGrowth * 100).toFixed(1)}% YoY` : `Revenue growth ${(revenueGrowth! * 100).toFixed(1)}% YoY`;
    return {
      score: Math.min(100, Math.max(0, score)),
      isProxy: epsGrowth === null,
      rawValue: label,
      explanation:
        pct >= 20
          ? `Strong growth of ${pct.toFixed(1)}% signals robust business expansion.`
          : pct >= 0
          ? `Moderate growth of ${pct.toFixed(1)}% — business is expanding but not dramatically.`
          : `Negative growth of ${pct.toFixed(1)}% is a concern — revenue/earnings are contracting.`,
    };
  }

  // Volume proxy
  const isProxy = true;
  if (avgVolume && avgVolume > 0) {
    const ratio = volume / avgVolume;
    const score = Math.min(100, Math.max(0, Math.round(50 + (ratio - 1) * 25)));
    return {
      score,
      isProxy,
      rawValue: `Volume ${volume.toLocaleString()} vs avg ${avgVolume.toLocaleString()} (${(ratio * 100).toFixed(0)}%)`,
      explanation: `No EPS/revenue data available. Volume ratio vs average used as growth proxy. ${ratio > 1.2 ? 'Above-average volume may signal accumulation.' : ratio < 0.8 ? 'Below-average volume may signal waning interest.' : 'Volume is near average.'}`,
    };
  }

  return {
    score: 50,
    isProxy,
    rawValue: 'No growth data available',
    explanation: 'Insufficient data to compute a growth score. Using neutral 50.',
  };
}

// ---------- Confidence calc ----------

function calcConfidence(components: ValuationComponent[]): number {
  // Base confidence on % of real (non-proxy) data points
  const total = components.length;
  const real = components.filter((c) => !c.isProxy).length;
  const dataScore = (real / total) * 60; // up to 60 points for real data

  // Agreement bonus: if all components' scores agree (low variance), add confidence
  const scores = components.map((c) => c.score);
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  const variance = scores.reduce((sum, s) => sum + Math.pow(s - mean, 2), 0) / scores.length;
  const stdDev = Math.sqrt(variance);
  // Low std dev (< 15) = high agreement
  const agreementScore = Math.max(0, 40 - stdDev * 1.5); // up to 40 extra

  return Math.min(95, Math.max(15, Math.round(dataScore + agreementScore)));
}

// ---------- Plain-English explanation ----------

function buildExplanation(
  ticker: string,
  verdict: string,
  compositeScore: number,
  components: ValuationComponent[],
  inputs: ModelInputs,
): string {
  const verdictLine =
    verdict === 'Undervalued'
      ? `Our composite model scores ${ticker} at ${compositeScore.toFixed(0)}/100, placing it in the **Undervalued** range.`
      : verdict === 'Overvalued'
      ? `Our composite model scores ${ticker} at ${compositeScore.toFixed(0)}/100, placing it in the **Overvalued** range.`
      : `Our composite model scores ${ticker} at ${compositeScore.toFixed(0)}/100, indicating it is **Fairly Valued**.`;

  const momentumComp = components.find((c) => c.name === 'momentum');
  const valueComp = components.find((c) => c.name === 'value');
  const growthComp = components.find((c) => c.name === 'growth');
  const sentComp = components.find((c) => c.name === 'sentiment');

  const lines: string[] = [verdictLine];

  if (valueComp) {
    lines.push(`From a valuation perspective, ${valueComp.explanation.toLowerCase()}`);
  }
  if (momentumComp) {
    lines.push(`On momentum, ${momentumComp.explanation.toLowerCase()}`);
  }
  if (growthComp) {
    lines.push(`For growth, ${growthComp.explanation.toLowerCase()}`);
  }
  if (sentComp) {
    lines.push(
      sentComp.score > 60
        ? `Market sentiment appears broadly positive, which adds a modest tailwind.`
        : sentComp.score < 40
        ? `Market sentiment skews negative, which weighs on the overall score.`
        : `Market sentiment is broadly neutral.`,
    );
  }

  if (inputs.dividendYield && inputs.dividendYield > 0) {
    lines.push(`The stock also offers a dividend yield of ${(inputs.dividendYield * 100).toFixed(2)}%, which provides additional return potential.`);
  }

  return lines.join(' ');
}

// ---------- Main analyze function ----------

export class ValuationEngine {
  static analyze(
    ticker: string,
    priceMetrics: PriceMetrics,
    detailed: Partial<DetailedMetrics> = {},
  ): ValuationResult {
    const { currentPrice, high52, low52, volume } = priceMetrics;

    // 1. Momentum score M
    const momentumData = scoreMomentum(currentPrice, high52, low52);
    const M = momentumData.score;

    // 2. Value score V
    const priceVsRange = high52 > low52 ? (100 * (currentPrice - low52)) / (high52 - low52) : 50;
    const valueData = scoreValue(
      detailed.peRatio ?? null,
      detailed.forwardPE ?? null,
      priceVsRange,
    );
    const V = valueData.score;

    // 3. Growth score G
    const growthData = scoreGrowth(
      detailed.epsGrowthYoY ?? null,
      detailed.revenueGrowthYoY ?? null,
      volume,
      detailed.avgVolume ?? null,
    );
    const G = growthData.score;

    // 4. Sentiment score S
    const headlines = detailed.recentHeadlines ?? [];
    const S = scoreSentiment(headlines);
    const sentIsProxy = headlines.length === 0;

    // 5. Composite C = 0.35*V + 0.25*(100-M) + 0.20*G + 0.20*S
    const C = 0.35 * V + 0.25 * (100 - M) + 0.20 * G + 0.20 * S;

    const verdict: ValuationResult['verdict'] =
      C >= 65 ? 'Undervalued' : C < 40 ? 'Overvalued' : 'Fairly Valued';

    const components: ValuationComponent[] = [
      {
        name: 'value',
        label: 'Value (35%)',
        score: V,
        rawValue: valueData.rawValue,
        isProxy: valueData.isProxy,
        explanation: valueData.explanation,
      },
      {
        name: 'momentum',
        label: 'Momentum — Inverted (25%)',
        score: Math.round(100 - M),
        rawValue: momentumData.rawValue,
        isProxy: false,
        explanation: momentumData.explanation,
      },
      {
        name: 'growth',
        label: 'Growth (20%)',
        score: G,
        rawValue: growthData.rawValue,
        isProxy: growthData.isProxy,
        explanation: growthData.explanation,
      },
      {
        name: 'sentiment',
        label: 'Sentiment (20%)',
        score: S,
        rawValue: sentIsProxy ? 'Neutral proxy (no headlines)' : `${headlines.length} headlines scored`,
        isProxy: sentIsProxy,
        explanation: sentIsProxy
          ? 'No news headlines available. Neutral sentiment assumed.'
          : `Keyword analysis of ${headlines.length} recent headlines.`,
      },
    ];

    const confidence = calcConfidence(components);

    const modelInputs: ModelInputs = {
      currentPrice,
      high52,
      low52,
      peRatio: detailed.peRatio ?? null,
      forwardPE: detailed.forwardPE ?? null,
      epsTTM: detailed.epsTTM ?? null,
      epsGrowthYoY: detailed.epsGrowthYoY ?? null,
      revenueGrowthYoY: detailed.revenueGrowthYoY ?? null,
      volume,
      avgVolume: detailed.avgVolume ?? null,
      beta: detailed.beta ?? null,
      marketCap: detailed.marketCap ?? null,
      dividendYield: detailed.dividendYield ?? null,
      sentimentScore: S,
      sentimentSource: sentIsProxy ? 'proxy' : 'headlines',
    };

    const plainEnglishExplanation = buildExplanation(ticker, verdict, C, components, modelInputs);

    // Data quality
    const realDataCount = [
      detailed.peRatio ?? detailed.forwardPE,
      detailed.epsGrowthYoY ?? detailed.revenueGrowthYoY,
    ].filter((v) => v !== null && v !== undefined).length;
    const dataQuality: ValuationResult['dataQuality'] =
      realDataCount >= 2 ? 'high' : realDataCount === 1 ? 'medium' : 'low';

    // Legacy explanation for backward compat
    const legacyExplanation = plainEnglishExplanation;

    return {
      verdict,
      status: verdict === 'Fairly Valued' ? 'Fair Value' : verdict,
      compositeScore: Math.round(C * 100) / 100,
      confidence,
      confidenceScore: confidence,
      momentumScore: M,
      valueScore: V,
      growthScore: G,
      sentimentScore: S,
      components,
      plainEnglishExplanation,
      modelInputs,
      explanation: legacyExplanation,
      dataQuality,
    };
  }
}
