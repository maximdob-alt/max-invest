import React, { useMemo, useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { RefreshCw } from 'lucide-react';
import { useAppContext } from '../store/AppContext';
import { MetricCard } from '../components/MetricCard';
import { ChartWidget } from '../components/ChartWidget';
import { stockApi } from '../api/stockApi';
import './Dashboard.css';

type TimeRange = '1D' | '5D' | '1M' | '3M' | '6M' | '1Y';

export const Dashboard: React.FC = () => {
  const { portfolio, refreshData, isLoading, formatCurrency } = useAppContext();

  // Metrics Logic
  const { totalValue, totalPreviousValue, bestPerformer } = useMemo(() => {
    let tValue = 0;
    let tPrevValue = 0;
    let best: any = null;

    portfolio.forEach(asset => {
      const val = asset.currentPrice * (asset.shares || 0);
      // Ensure we have a valid previous close, otherwise fallback to current price
      const prev = (asset.previousClose || asset.currentPrice) * (asset.shares || 0);
      
      tValue += val;
      tPrevValue += prev;

      if (!best || asset.changePercent > best.changePercent) {
        best = asset;
      }
    });

    return { totalValue: tValue, totalPreviousValue: tPrevValue, bestPerformer: best };
  }, [portfolio]);

  const dailyProfit = totalValue - totalPreviousValue;
  const profitChangePercent = totalPreviousValue > 0 
    ? ((totalValue - totalPreviousValue) / totalPreviousValue) * 100 
    : 0;

  // Chart Logic
  const [range, setRange] = useState<TimeRange>('1M');
  const [chartData, setChartData] = useState<{ date: string; price: number }[]>([]);
  const [loadingChart, setLoadingChart] = useState(false);
  const [chartError, setChartError] = useState('');

  useEffect(() => {
    if (portfolio.length === 0) {
      setChartData([]);
      return;
    }

    const fetchPortfolioHistory = async () => {
      setLoadingChart(true);
      setChartError('');

      try {
        // Fetch history for all assets in the portfolio concurrently
        const histories = await Promise.all(
          portfolio.map(async (asset) => {
            const data = await stockApi.getHistoricalData(asset.ticker, range);
            return { asset, data };
          })
        );

        // Map all timestamps from all assets to aggregate total portfolio value
        const timeMap = new Map<number, number>();
        
        histories.forEach(({ asset, data }) => {
          if (data.s === 'ok' && data.t && data.c) {
            data.t.forEach((time: number, idx: number) => {
              const price = data.c[idx];
              if (price !== null) {
                const value = price * (asset.shares || 0);
                const currentTotal = timeMap.get(time) || 0;
                timeMap.set(time, currentTotal + value);
              }
            });
          }
        });

        if (timeMap.size === 0) {
          setChartData([]);
          setChartError('No historical data available for the current portfolio.');
          return;
        }

        // Sort timestamps chronologically
        const sortedTimes = Array.from(timeMap.keys()).sort((a, b) => a - b);
        
        let initialValue = 0;
        if (sortedTimes.length > 0) {
          initialValue = timeMap.get(sortedTimes[0]) || 0;
        }

        const formattedData = sortedTimes.map(time => {
          const price = timeMap.get(time) || 0;
          const changeFromStart = initialValue > 0 ? ((price - initialValue) / initialValue) * 100 : 0;
          return {
            date: new Date(time * 1000).toLocaleDateString(),
            price: price,
            change: changeFromStart
          };
        });

        setChartData(formattedData);

      } catch (err: any) {
        setChartError(err.message || 'Failed to aggregate portfolio history.');
      } finally {
        setLoadingChart(false);
      }
    };

    fetchPortfolioHistory();
  }, [portfolio, range]);

  const ranges: TimeRange[] = ['1D', '5D', '1M', '3M', '6M', '1Y'];

  return (
    <div className="page-container">
      <header className="page-header flex-between">
        <div>
          <motion.h1 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
          >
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
        <button className="btn-primary flex-center" onClick={refreshData} disabled={isLoading} style={{ gap: '0.5rem' }}>
          <RefreshCw size={18} className={isLoading ? 'spinning' : ''} />
          {isLoading ? 'Refreshing...' : 'Refresh Data'}
        </button>
      </header>

      <div className="metrics-grid">
        <MetricCard 
          title="Total Balance" 
          value={formatCurrency(totalValue)} 
          prefix="" 
          change={profitChangePercent} 
          delay={0.1}
        />
        <MetricCard 
          title="Daily Profit" 
          value={formatCurrency(Math.abs(dailyProfit))} 
          prefix={dailyProfit >= 0 ? "+" : "-"} 
          change={profitChangePercent} 
          delay={0.2}
        />
        <MetricCard 
          title="Best Performer" 
          value={bestPerformer ? bestPerformer.ticker : '--'} 
          change={bestPerformer ? bestPerformer.changePercent : undefined} 
          delay={0.3}
        />
      </div>

      <div className="dashboard-content">
        <div className="chart-section glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="chart-controls flex-between">
            <h2 className="section-title" style={{ margin: 0 }}>Performance History</h2>
            <div className="range-selector">
              {ranges.map(r => (
                <button 
                  key={r} 
                  className={`range-btn ${range === r ? 'active' : ''}`}
                  onClick={() => setRange(r)}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
          
          {loadingChart ? (
            <div className="chart-loading flex-center" style={{ height: 350 }}>Loading chart data...</div>
          ) : chartError ? (
            <div className="chart-error flex-center text-danger" style={{ height: 350 }}>{chartError}</div>
          ) : portfolio.length === 0 ? (
            <div className="chart-empty flex-center text-muted" style={{ height: 350 }}>Add assets to your portfolio to view history.</div>
          ) : (
            <ChartWidget 
              data={chartData} 
              height={350} 
              color="var(--accent-primary)" 
            />
          )}
        </div>
      </div>
    </div>
  );
};
