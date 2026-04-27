import React, { useMemo, useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, BrainCircuit, ChevronDown, ChevronUp, AlertCircle } from 'lucide-react';
import { useAppContext } from '../store/AppContext';
import { ValuationEngine } from '../engine/ValuationEngine';
import { ChartWidget } from '../components/ChartWidget';
import { stockApi } from '../api/stockApi';
import type { DetailedMetrics } from '../api/stockApi';
import { useScrollAnimation } from '../utils/useScrollAnimation';
import { formatCompact, formatPercent, formatNumber } from '../utils/formatNumber';
import './AssetDetail.css';

type TimeRange = '1D' | '5D' | '1M' | '3M' | '6M' | '1Y';

const NA_TOOLTIP = 'This data point is not available from Yahoo Finance for this security.';

interface MetricRowProps {
  label: string;
  value: string | null;
  valueClass?: string;
}

const MetricRow: React.FC<MetricRowProps> = ({ label, value, valueClass }) => (
  <div className="metric-row">
    <span className="text-muted">{label}</span>
    {value === null || value === 'N/A' ? (
      <span
        className="metric-na"
        data-tooltip={NA_TOOLTIP}
      >
        N/A <AlertCircle size={12} style={{ display: 'inline', verticalAlign: 'middle', opacity: 0.5 }} />
      </span>
    ) : (
      <span className={`font-medium ${valueClass ?? ''}`}>{value}</span>
    )}
  </div>
);

// Skeleton for chart and metrics
const SkeletonMetrics: React.FC = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
    {[...Array(8)].map((_, i) => (
      <div key={i} className="metric-row">
        <span className="skeleton skeleton-text w-1-2" />
        <span className="skeleton skeleton-text w-1-4" />
      </div>
    ))}
  </div>
);

const SkeletonChart: React.FC<{ height: number }> = ({ height }) => (
  <div className="skeleton skeleton-chart" style={{ height }} />
);

export const AssetDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { portfolio, watchlist, formatCurrency } = useAppContext();
  const scrollRef = useScrollAnimation(100);

  const [range, setRange]               = useState<TimeRange>('1M');
  const [chartData, setChartData]       = useState<{ date: string; price: number }[]>([]);
  const [loadingChart, setLoadingChart] = useState(true);
  const [chartError, setChartError]     = useState('');
  const [chartPerf, setChartPerf]       = useState<number | null>(null);

  const [detailedMetrics, setDetailedMetrics] = useState<DetailedMetrics | null>(null);
  const [loadingMetrics, setLoadingMetrics]   = useState(true);

  const [showModelInputs, setShowModelInputs] = useState(false);

  const valuationRef = useRef<HTMLDivElement>(null);

  const asset = useMemo(
    () => portfolio.find((a) => a.ticker === id) || watchlist.find((a) => a.ticker === id),
    [id, portfolio, watchlist],
  );

  // Fetch detailed metrics once on mount
  useEffect(() => {
    if (!asset) return;
    setLoadingMetrics(true);
    stockApi.getDetailedMetrics(asset.ticker)
      .then((m) => setDetailedMetrics(m))
      .catch(() => setDetailedMetrics(null))
      .finally(() => setLoadingMetrics(false));
  }, [asset?.ticker]);

  // Fetch chart data on range change
  useEffect(() => {
    if (!asset) return;

    const fetchChart = async () => {
      setLoadingChart(true);
      setChartError('');
      try {
        const data = await stockApi.getHistoricalData(asset.ticker, range);

        if (data.s === 'no_data' || !data.c || data.c.length === 0) {
          setChartData([]);
          setChartPerf(null);
          setChartError('No chart data available for this range.');
        } else {
          const validData = data.t
            .map((time: number, index: number) => ({ time, price: data.c[index] }))
            .filter((item) => item.price !== null && item.price !== undefined) as { time: number; price: number }[];

          const formatted = validData.map((item) => ({
            date: new Date(item.time * 1000).toLocaleDateString(),
            price: item.price,
          }));
          setChartData(formatted);

          // Compute performance for this timeframe
          if (formatted.length >= 2) {
            const first = formatted[0].price;
            const last  = formatted[formatted.length - 1].price;
            setChartPerf((last - first) / first);
          } else {
            setChartPerf(null);
          }
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to load chart.';
        setChartError(msg);
        setChartPerf(null);
      } finally {
        setLoadingChart(false);
      }
    };

    fetchChart();
  }, [asset?.ticker, range]);

  const valuation = useMemo(() => {
    if (!asset) return null;
    return ValuationEngine.analyze(
      asset.ticker,
      {
        currentPrice: asset.currentPrice,
        previousClose: asset.previousClose,
        high52: asset.high52,
        low52: asset.low52,
        volume: asset.volume,
      },
      detailedMetrics ?? {},
    );
  }, [asset, detailedMetrics]);

  if (!asset) {
    return (
      <div className="page-container">
        <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center' }}>
          <AlertCircle size={48} style={{ margin: '0 auto 1rem', color: 'var(--danger)' }} />
          <h2>Asset Not Found</h2>
          <p className="text-muted" style={{ marginTop: '0.5rem' }}>
            This ticker isn't in your portfolio or watchlist.
          </p>
          <button className="btn-primary" style={{ marginTop: '1.5rem' }} onClick={() => navigate(-1)}>
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const isPositive = asset.changePercent >= 0;
  const chartColor =
    chartPerf === null
      ? isPositive ? 'var(--success)' : 'var(--danger)'
      : chartPerf >= 0 ? 'var(--success)' : 'var(--danger)';
  const ranges: TimeRange[] = ['1D', '5D', '1M', '3M', '6M', '1Y'];

  const verdictBg =
    valuation?.verdict === 'Undervalued' ? 'var(--success)' :
    valuation?.verdict === 'Overvalued'  ? 'var(--danger)'  : 'var(--warning)';

  const scoreBarColor = (score: number) =>
    score >= 60 ? 'var(--success)' : score >= 40 ? 'var(--warning)' : 'var(--danger)';

  const mi = valuation?.modelInputs;

  return (
    <div className="page-container" ref={scrollRef}>
      <button className="back-btn flex-center" onClick={() => navigate(-1)}>
        <ArrowLeft size={18} />
        <span>Back</span>
      </button>

      {/* Header */}
      <motion.header
        className="asset-header glass-panel"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="asset-title-group">
          <div className="asset-avatar-large">{asset.ticker.substring(0, 1)}</div>
          <div>
            <h1 className="asset-main-title">{asset.name}</h1>
            <div className="asset-ticker-badge">{asset.ticker}</div>
          </div>
        </div>
        <div className="asset-price-group">
          <div className="asset-large-price">{formatCurrency(asset.currentPrice)}</div>
          <div className={`asset-change ${isPositive ? 'text-success' : 'text-danger'}`}>
            {isPositive ? '+' : ''}{formatPercent(asset.changePercent)} Today
          </div>
        </div>
      </motion.header>

      {/* Chart */}
      <div className="chart-section glass-panel scroll-reveal" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div className="chart-controls flex-between">
          <h2 className="section-title" style={{ margin: 0 }}>Price History</h2>
          <div className="range-selector">
            {ranges.map((r) => (
              <button
                key={r}
                className={`range-btn ${range === r ? 'active' : ''}`}
                style={range === r ? { background: chartColor, color: '#fff', borderColor: 'var(--border-color)' } : {}}
                onClick={() => setRange(r)}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {loadingChart ? (
          <SkeletonChart height={400} />
        ) : chartError ? (
          <div className="chart-error flex-center" style={{ height: 400, flexDirection: 'column', gap: '0.5rem' }}>
            <AlertCircle size={32} style={{ color: 'var(--danger)' }} />
            <span className="text-danger" style={{ fontWeight: 600 }}>{chartError}</span>
          </div>
        ) : (
          <ChartWidget
            data={chartData}
            color={chartColor}
            height={400}
            gradientId={`chartGradient-${asset.ticker}-${range}`}
          />
        )}

        {chartPerf !== null && !loadingChart && (
          <div style={{ textAlign: 'right', fontSize: '0.875rem' }}>
            <span className="text-muted">Period return: </span>
            <span className={chartPerf >= 0 ? 'text-success font-medium' : 'text-danger font-medium'}>
              {chartPerf >= 0 ? '+' : ''}{formatPercent(chartPerf * 100)}
            </span>
          </div>
        )}
      </div>

      <div className="details-grid scroll-reveal">
        {/* AI Valuation Card */}
        <motion.div
          ref={valuationRef}
          className="ai-valuation-card glass-panel"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <div className="card-header">
            <BrainCircuit className="text-accent-secondary" size={24} />
            <h2>AI Valuation Engine</h2>
            {valuation && (
              <span
                className="data-quality-badge"
                data-quality={valuation.dataQuality}
                data-tooltip={`Data quality: ${valuation.dataQuality} — ${valuation.dataQuality === 'high' ? 'most metrics sourced from real fundamentals' : valuation.dataQuality === 'medium' ? 'some metrics use proxies' : 'most metrics rely on technical proxies'}`}
              >
                {valuation.dataQuality.toUpperCase()} DATA
              </span>
            )}
          </div>

          {valuation ? (
            <>
              {/* Verdict + Confidence */}
              <div className="valuation-score-container">
                <div className="status-badge" style={{ background: verdictBg, color: '#fff', border: '1px solid var(--border-color)' }}>
                  {valuation.verdict}
                </div>
                <div className="confidence-meter">
                  <span className="text-muted text-sm" style={{ fontWeight: 600 }}>Confidence</span>
                  <div className="meter-bg">
                    <div className="meter-fill" style={{ width: `${valuation.confidence}%`, background: 'var(--accent-primary)' }} />
                  </div>
                  <span className="font-medium">{valuation.confidence.toFixed(2)}%</span>
                </div>
              </div>

              {/* Composite Score Display */}
              <div className="composite-score-bar">
                <div className="composite-score-label">
                  <span className="text-muted text-sm">Composite Score</span>
                  <span className="font-bold" style={{ fontSize: '1.5rem', color: verdictBg }}>
                    {valuation.compositeScore.toFixed(1)}<span style={{ fontSize: '1rem', fontWeight: 400, color: 'var(--text-muted)' }}>/100</span>
                  </span>
                </div>
                <div className="meter-bg" style={{ height: '8px' }}>
                  <div
                    className="meter-fill"
                    style={{
                      width: `${valuation.compositeScore}%`,
                      background: `linear-gradient(to right, var(--danger), var(--warning) 40%, var(--success) 65%)`,
                      backgroundSize: '200% 100%',
                      backgroundPositionX: `${100 - valuation.compositeScore}%`,
                    }}
                  />
                </div>
                <div className="score-scale">
                  <span className="text-muted text-sm">Overvalued</span>
                  <span className="text-muted text-sm">Fairly Valued</span>
                  <span className="text-muted text-sm">Undervalued</span>
                </div>
              </div>

              {/* Component Breakdown */}
              <div className="components-breakdown">
                <h3 style={{ fontSize: '1rem', marginBottom: '1rem' }}>Component Breakdown</h3>
                {valuation.components.map((comp) => (
                  <div key={comp.name} className="component-row">
                    <div className="component-header">
                      <span className="component-label">
                        {comp.label}
                        {comp.isProxy && (
                          <span
                            className="proxy-badge"
                            data-tooltip="This score uses a proxy because real data isn't available."
                          >
                            PROXY
                          </span>
                        )}
                      </span>
                      <span className="component-score" style={{ color: scoreBarColor(comp.score) }}>
                        {comp.score.toFixed(0)}/100
                      </span>
                    </div>
                    <div className="meter-bg" style={{ height: '6px' }}>
                      <div
                        className="meter-fill"
                        style={{ width: `${comp.score}%`, background: scoreBarColor(comp.score), transition: 'width 0.6s ease' }}
                      />
                    </div>
                    <p className="component-explanation text-muted text-sm">{comp.rawValue}</p>
                  </div>
                ))}
              </div>

              {/* Plain-English Explanation */}
              <div className="ai-explanation">
                <h3 style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>Analysis</h3>
                <p>{valuation.plainEnglishExplanation}</p>
              </div>

              {/* Expandable Model Inputs */}
              <div className="model-inputs-section">
                <button
                  className="model-inputs-toggle"
                  onClick={() => setShowModelInputs((p) => !p)}
                  aria-expanded={showModelInputs}
                >
                  <span>Model Inputs</span>
                  {showModelInputs ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                {showModelInputs && mi && (
                  <div className="model-inputs-grid">
                    <div className="input-pair"><span className="text-muted">Current Price</span><span>{formatCurrency(mi.currentPrice)}</span></div>
                    <div className="input-pair"><span className="text-muted">52W High</span><span>{formatCurrency(mi.high52)}</span></div>
                    <div className="input-pair"><span className="text-muted">52W Low</span><span>{formatCurrency(mi.low52)}</span></div>
                    <div className="input-pair"><span className="text-muted">P/E Ratio</span><span>{mi.peRatio !== null ? mi.peRatio.toFixed(2) : 'N/A'}</span></div>
                    <div className="input-pair"><span className="text-muted">EPS TTM</span><span>{mi.epsTTM !== null ? formatCurrency(mi.epsTTM) : 'N/A'}</span></div>
                    <div className="input-pair"><span className="text-muted">EPS Growth YoY</span><span>{mi.epsGrowthYoY !== null ? formatPercent(mi.epsGrowthYoY * 100) : 'N/A'}</span></div>
                    <div className="input-pair"><span className="text-muted">Volume</span><span>{mi.volume.toLocaleString()}</span></div>
                    <div className="input-pair"><span className="text-muted">Avg Volume</span><span>{mi.avgVolume !== null ? mi.avgVolume.toLocaleString() : 'N/A'}</span></div>
                    <div className="input-pair"><span className="text-muted">Sentiment Score</span><span>{mi.sentimentScore}/100 ({mi.sentimentSource})</span></div>
                    <div className="input-pair"><span className="text-muted">Beta</span><span>{mi.beta !== null ? mi.beta.toFixed(2) : 'N/A'}</span></div>
                    <div className="input-pair"><span className="text-muted">Market Cap</span><span>{mi.marketCap !== null ? formatCompact(mi.marketCap) : 'N/A'}</span></div>
                    <div className="input-pair"><span className="text-muted">Dividend Yield</span><span>{mi.dividendYield !== null ? formatPercent(mi.dividendYield * 100) : 'N/A'}</span></div>
                  </div>
                )}
              </div>

              {/* Disclaimer */}
              <p className="valuation-disclaimer">
                ⚠️ This valuation is generated by a quantitative model for informational purposes only. It is <strong>not financial advice</strong>. Always conduct your own research before making investment decisions.
              </p>
            </>
          ) : (
            <div style={{ padding: '1rem' }}>
              <div className="skeleton skeleton-text w-full" style={{ height: '2rem', marginBottom: '1rem' }} />
              <div className="skeleton skeleton-text w-3-4" />
              <div className="skeleton skeleton-text w-1-2" />
            </div>
          )}
        </motion.div>

        {/* Financial Metrics */}
        <motion.div
          className="metrics-list-card glass-panel"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <h2 className="card-title">Financial &amp; Trading Metrics</h2>
          {loadingMetrics ? (
            <SkeletonMetrics />
          ) : (
            <div className="metrics-list">
              <div className="metrics-section-label">Valuation</div>
              <MetricRow label="P/E Ratio (TTM)" value={detailedMetrics?.peRatio !== null && detailedMetrics?.peRatio !== undefined ? detailedMetrics.peRatio.toFixed(2) : null} />
              <MetricRow label="Forward P/E"     value={detailedMetrics?.forwardPE !== null && detailedMetrics?.forwardPE !== undefined ? detailedMetrics.forwardPE.toFixed(2) : null} />
              <MetricRow label="PEG Ratio"       value={detailedMetrics?.pegRatio !== null && detailedMetrics?.pegRatio !== undefined ? detailedMetrics.pegRatio.toFixed(2) : null} />
              <MetricRow label="Price / Book"    value={detailedMetrics?.priceToBook !== null && detailedMetrics?.priceToBook !== undefined ? detailedMetrics.priceToBook.toFixed(2) : null} />

              <div className="metrics-section-label">Earnings</div>
              <MetricRow label="EPS (TTM)"       value={detailedMetrics?.epsTTM !== null && detailedMetrics?.epsTTM !== undefined ? formatCurrency(detailedMetrics.epsTTM) : null} />
              <MetricRow label="EPS Growth YoY"  value={detailedMetrics?.epsGrowthYoY !== null && detailedMetrics?.epsGrowthYoY !== undefined ? formatPercent(detailedMetrics.epsGrowthYoY * 100, true) : null} valueClass={detailedMetrics?.epsGrowthYoY !== null && detailedMetrics?.epsGrowthYoY !== undefined ? (detailedMetrics.epsGrowthYoY >= 0 ? 'text-success' : 'text-danger') : ''} />

              <div className="metrics-section-label">Size</div>
              <MetricRow label="Market Cap"       value={detailedMetrics?.marketCap !== null && detailedMetrics?.marketCap !== undefined ? formatCompact(detailedMetrics.marketCap) : null} />
              <MetricRow label="Enterprise Value" value={detailedMetrics?.enterpriseValue !== null && detailedMetrics?.enterpriseValue !== undefined ? formatCompact(detailedMetrics.enterpriseValue) : null} />

              <div className="metrics-section-label">Dividends</div>
              <MetricRow label="Dividend Yield"  value={detailedMetrics?.dividendYield !== null && detailedMetrics?.dividendYield !== undefined ? formatPercent(detailedMetrics.dividendYield * 100) : null} />
              <MetricRow label="Payout Ratio"    value={detailedMetrics?.payoutRatio !== null && detailedMetrics?.payoutRatio !== undefined ? formatPercent(detailedMetrics.payoutRatio * 100) : null} />

              <div className="metrics-section-label">Growth &amp; Margins</div>
              <MetricRow label="Revenue Growth YoY" value={detailedMetrics?.revenueGrowthYoY !== null && detailedMetrics?.revenueGrowthYoY !== undefined ? formatPercent(detailedMetrics.revenueGrowthYoY * 100, true) : null} valueClass={detailedMetrics?.revenueGrowthYoY !== null && detailedMetrics?.revenueGrowthYoY !== undefined ? (detailedMetrics.revenueGrowthYoY >= 0 ? 'text-success' : 'text-danger') : ''} />
              <MetricRow label="Profit Margin"      value={detailedMetrics?.profitMargin !== null && detailedMetrics?.profitMargin !== undefined ? formatPercent(detailedMetrics.profitMargin * 100) : null} />

              <div className="metrics-section-label">Health</div>
              <MetricRow label="Debt / Equity"   value={detailedMetrics?.debtToEquity !== null && detailedMetrics?.debtToEquity !== undefined ? detailedMetrics.debtToEquity.toFixed(2) : null} />
              <MetricRow label="Current Ratio"   value={detailedMetrics?.currentRatio !== null && detailedMetrics?.currentRatio !== undefined ? detailedMetrics.currentRatio.toFixed(2) : null} />

              <div className="metrics-section-label">Trading</div>
              <MetricRow label="Beta"            value={detailedMetrics?.beta !== null && detailedMetrics?.beta !== undefined ? detailedMetrics.beta.toFixed(2) : null} />
              <MetricRow label="Avg Volume"      value={detailedMetrics?.avgVolume !== null && detailedMetrics?.avgVolume !== undefined ? formatCompact(detailedMetrics.avgVolume) : null} />
              <MetricRow label="Short Float %"   value={detailedMetrics?.shortFloatPercent !== null && detailedMetrics?.shortFloatPercent !== undefined ? formatPercent(detailedMetrics.shortFloatPercent * 100) : null} />
              <MetricRow label="Volume"          value={formatNumber(asset.volume, { style: 'compact' })} />
              <MetricRow label="52W High"        value={formatCurrency(asset.high52)} />
              <MetricRow label="52W Low"         value={formatCurrency(asset.low52)} />

              {/* ETF-specific */}
              {(detailedMetrics?.netAssets !== null && detailedMetrics?.netAssets !== undefined ||
                detailedMetrics?.expenseRatio !== null && detailedMetrics?.expenseRatio !== undefined) && (
                <>
                  <div className="metrics-section-label">ETF Info</div>
                  <MetricRow label="Net Assets"       value={detailedMetrics?.netAssets !== null && detailedMetrics?.netAssets !== undefined ? formatCompact(detailedMetrics.netAssets) : null} />
                  <MetricRow label="Expense Ratio"    value={detailedMetrics?.expenseRatio !== null && detailedMetrics?.expenseRatio !== undefined ? formatPercent(detailedMetrics.expenseRatio * 100) : null} />
                  <MetricRow label="Distribution Yield" value={detailedMetrics?.distributionYield !== null && detailedMetrics?.distributionYield !== undefined ? formatPercent(detailedMetrics.distributionYield * 100) : null} />
                </>
              )}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};
