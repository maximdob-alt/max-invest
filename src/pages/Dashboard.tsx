import React, { useMemo, useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { RefreshCw, AlertCircle } from 'lucide-react';
import { useAppContext } from '../store/AppContext';
import type { PortfolioItem } from '../store/AppContext';
import { MetricCard } from '../components/MetricCard';
import { ChartWidget } from '../components/ChartWidget';
import { stockApi } from '../api/stockApi';
import { useScrollAnimation } from '../utils/useScrollAnimation';
import './Dashboard.css';

type TimeRange = '1D' | '5D' | '1M' | '3M' | '6M' | '1Y';

const SkeletonChart: React.FC<{ height: number }> = ({ height }) => (
  <div className="skeleton skeleton-chart" style={{ height }} />
);

export const Dashboard: React.FC = () => {
  const { portfolio, refreshData, isLoading, formatCurrency } = useAppContext();
  const scrollRef = useScrollAnimation(70);

  // Metrics
  const { totalValue, totalPreviousValue, bestPerformer } = useMemo(() => {
    let tValue = 0;
    let tPrevValue = 0;
    let best: PortfolioItem | null = null;

    portfolio.forEach((asset) => {
      const val  = asset.currentPrice * (asset.shares || 0);
      const prev = (asset.previousClose || asset.currentPrice) * (asset.shares || 0);
      tValue    += val;
      tPrevValue += prev;
      if (!best || asset.changePercent > best.changePercent) best = asset;
    });

    return { totalValue: tValue, totalPreviousValue: tPrevValue, bestPerformer: best };
  }, [portfolio]);

  const dailyProfit       = totalValue - totalPreviousValue;
  const profitChangePercent = totalPreviousValue > 0
    ? ((totalValue - totalPreviousValue) / totalPreviousValue) * 100
    : 0;

  // Chart
  const [range, setRange]               = useState<TimeRange>('1M');
  const [chartData, setChartData]       = useState<{ date: string; price: number }[]>([]);
  const [loadingChart, setLoadingChart] = useState(false);
  const [chartError, setChartError]     = useState('');
  const [chartPerf, setChartPerf]       = useState<number | null>(null);

  useEffect(() => {
    if (portfolio.length === 0) { setChartData([]); return; }

    const fetchPortfolioHistory = async () => {
      setLoadingChart(true);
      setChartError('');

      try {
        const histories = await Promise.all(
          portfolio.map(async (asset) => {
            const data = await stockApi.getHistoricalData(asset.ticker, range);
            return { asset, data };
          }),
        );

        const timeMap = new Map<number, number>();
        histories.forEach(({ asset, data }) => {
          if (data.s === 'ok' && data.t && data.c) {
            data.t.forEach((time: number, idx: number) => {
              const price = data.c[idx];
              if (price !== null && price !== undefined) {
                const value = price * (asset.shares || 0);
                timeMap.set(time, (timeMap.get(time) || 0) + value);
              }
            });
          }
        });

        if (timeMap.size === 0) {
          setChartData([]);
          setChartPerf(null);
          setChartError('No historical data available for the current portfolio.');
          return;
        }

        const sortedTimes = Array.from(timeMap.keys()).sort((a, b) => a - b);
        const formattedData = sortedTimes.map((time) => ({
          date: new Date(time * 1000).toLocaleDateString(),
          price: timeMap.get(time) || 0,
        }));

        setChartData(formattedData);

        // Compute period performance for color
        if (formattedData.length >= 2) {
          const first = formattedData[0].price;
          const last  = formattedData[formattedData.length - 1].price;
          setChartPerf(first > 0 ? (last - first) / first : null);
        } else {
          setChartPerf(null);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to aggregate portfolio history.';
        setChartError(msg);
        setChartPerf(null);
      } finally {
        setLoadingChart(false);
      }
    };

    fetchPortfolioHistory();
  }, [portfolio, range]);

  const ranges: TimeRange[]  = ['1D', '5D', '1M', '3M', '6M', '1Y'];
  const chartColor = chartPerf !== null
    ? (chartPerf >= 0 ? 'var(--success)' : 'var(--danger)')
    : 'var(--accent-primary)';

  return (
    <div className="page-container">
      <header className="page-header flex-between">
        <div>
          <motion.h1 initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
            Portfolio Overview
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="text-muted mt-1"
          >
            Welcome back. Here's how your assets are performing today.
          </motion.p>
        </div>
        <button
          className="btn-primary flex-center"
          onClick={refreshData}
          disabled={isLoading}
          style={{ gap: '0.5rem' }}
        >
          <RefreshCw size={18} className={isLoading ? 'spinning' : ''} />
          {isLoading ? 'Refreshing...' : 'Refresh Data'}
        </button>
      </header>

      {/* Metric Cards with scroll reveal */}
      <div ref={scrollRef} className="metrics-grid">
        <div className="scroll-reveal">
          <MetricCard
            title="Total Balance"
            value={formatCurrency(totalValue)}
            prefix=""
            change={profitChangePercent}
            delay={0}
          />
        </div>
        <div className="scroll-reveal">
          <MetricCard
            title="Daily Profit"
            value={formatCurrency(Math.abs(dailyProfit))}
            prefix={dailyProfit >= 0 ? '+' : '-'}
            change={profitChangePercent}
            delay={0}
          />
        </div>
        <div className="scroll-reveal">
          <MetricCard
            title="Best Performer"
            value={bestPerformer ? (bestPerformer as any).ticker : '--'}
            change={bestPerformer ? (bestPerformer as any).changePercent : undefined}
            delay={0}
          />
        </div>
      </div>

      <div className="dashboard-content scroll-reveal">
        <div className="chart-section glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="chart-controls flex-between">
            <h2 className="section-title" style={{ margin: 0 }}>Performance History</h2>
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
            <SkeletonChart height={350} />
          ) : chartError ? (
            <div className="flex-center" style={{ height: 350, flexDirection: 'column', gap: '0.5rem' }}>
              <AlertCircle size={32} style={{ color: 'var(--danger)' }} />
              <span className="text-danger" style={{ fontWeight: 600 }}>{chartError}</span>
            </div>
          ) : portfolio.length === 0 ? (
            <div className="flex-center text-muted" style={{ height: 350, flexDirection: 'column', gap: '0.5rem' }}>
              <span>Add assets to your portfolio to view history.</span>
            </div>
          ) : (
            <ChartWidget
              data={chartData}
              height={350}
              color={chartColor}
              gradientId={`dashGradient-${range}`}
            />
          )}

          {chartPerf !== null && !loadingChart && portfolio.length > 0 && (
            <div style={{ textAlign: 'right', fontSize: '0.875rem' }}>
              <span className="text-muted">Period return: </span>
              <span className={chartPerf >= 0 ? 'text-success font-medium' : 'text-danger font-medium'}>
                {chartPerf >= 0 ? '+' : ''}{(chartPerf * 100).toFixed(2)}%
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
