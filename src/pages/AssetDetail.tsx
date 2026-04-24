import React, { useMemo, useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, BrainCircuit } from 'lucide-react';
import { useAppContext } from '../store/AppContext';
import { ValuationEngine } from '../engine/ValuationEngine';
import { ChartWidget } from '../components/ChartWidget';
import { stockApi } from '../api/stockApi';
import './AssetDetail.css';

type TimeRange = '1D' | '5D' | '1M' | '3M' | '6M' | '1Y';

export const AssetDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>(); // Using ticker as ID
  const navigate = useNavigate();
  const { portfolio, watchlist, formatCurrency } = useAppContext();

  const [range, setRange] = useState<TimeRange>('1M');
  const [chartData, setChartData] = useState<{ date: string; price: number }[]>([]);
  const [loadingChart, setLoadingChart] = useState(false);
  const [chartError, setChartError] = useState('');

  const asset = useMemo(() => {
    return portfolio.find(a => a.ticker === id) || watchlist.find(a => a.ticker === id);
  }, [id, portfolio, watchlist]);

  const priceMetrics = useMemo(() => {
    if (!asset) return null;
    return {
      currentPrice: asset.currentPrice,
      previousClose: asset.previousClose,
      high52: asset.high52,
      low52: asset.low52,
      volume: asset.volume
    };
  }, [asset]);

  const valuation = useMemo(() => {
    if (!asset || !priceMetrics) return null;
    return ValuationEngine.analyze(asset.ticker, priceMetrics);
  }, [asset, priceMetrics]);

  useEffect(() => {
    if (!asset) return;

    const fetchChart = async () => {
      setLoadingChart(true);
      setChartError('');
      try {
        const data = await stockApi.getHistoricalData(asset.ticker, range);
        
        if (data.s === 'no_data' || !data.c || data.c.length === 0) {
          setChartData([]);
          setChartError('No chart data available for this range.');
        } else {
          // Filter out nulls from Yahoo Finance
          const validData = data.t.map((time: number, index: number) => ({
            time,
            price: data.c[index]
          })).filter((item: any) => item.price !== null);

          const formatted = validData.map((item: any) => ({
            date: new Date(item.time * 1000).toLocaleDateString(),
            price: item.price
          }));
          setChartData(formatted);
        }
      } catch (err: any) {
        setChartError(err.message || 'Failed to load chart.');
      } finally {
        setLoadingChart(false);
      }
    };

    fetchChart();
  }, [asset, range]);

  if (!asset || !valuation) {
    return <div className="page-container">Asset not found.</div>;
  }

  const isPositive = asset.changePercent >= 0;

  const ranges: TimeRange[] = ['1D', '5D', '1M', '3M', '6M', '1Y'];

  return (
    <div className="page-container">
      <button className="back-btn flex-center" onClick={() => navigate(-1)}>
        <ArrowLeft size={18} />
        <span>Back</span>
      </button>

      <header className="asset-header glass-panel">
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
            {isPositive ? '+' : ''}{asset.changePercent?.toFixed(2)}% Today
          </div>
        </div>
      </header>

      <div className="chart-section glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div className="chart-controls flex-between">
          <h2 className="section-title" style={{ margin: 0 }}>Price History</h2>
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
          <div className="chart-loading flex-center" style={{ height: 400 }}>Loading chart data...</div>
        ) : chartError ? (
          <div className="chart-error flex-center text-danger" style={{ height: 400 }}>{chartError}</div>
        ) : (
          <ChartWidget 
            data={chartData} 
            color={isPositive ? 'var(--success)' : 'var(--danger)'} 
            height={400} 
          />
        )}
      </div>

      <div className="details-grid">
        <motion.div className="ai-valuation-card glass-panel">
          <div className="card-header">
            <BrainCircuit className="text-accent-secondary" size={24} />
            <h2>AI Valuation Engine</h2>
          </div>
          <div className="valuation-score-container">
            <div className="status-badge" data-status={valuation.status}>
              {valuation.status}
            </div>
            <div className="confidence-meter">
              <span className="text-muted text-sm" style={{ fontWeight: 600 }}>Confidence</span>
              <div className="meter-bg">
                <div 
                  className="meter-fill" 
                  style={{ width: `${valuation.confidenceScore}%`, background: 'var(--accent-primary)' }}
                />
              </div>
              <span className="font-medium">{valuation.confidenceScore}%</span>
            </div>
          </div>
          <div className="ai-explanation">
            {valuation.explanation.split('\n').map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        </motion.div>

        <motion.div className="metrics-list-card glass-panel">
          <h2 className="card-title">Financial & Trading Metrics</h2>
          <div className="metrics-list">
            <div className="metric-row">
              <span className="text-muted">P/E Ratio</span>
              <span className="font-medium">N/A</span>
            </div>
            <div className="metric-row">
              <span className="text-muted">EPS (TTM)</span>
              <span className="font-medium">N/A</span>
            </div>
            <div className="metric-row">
              <span className="text-muted">Market Cap</span>
              <span className="font-medium">N/A</span>
            </div>
            <div className="metric-row">
              <span className="text-muted">Volume</span>
              <span className="font-medium">{asset.volume ? asset.volume.toLocaleString() : 'N/A'}</span>
            </div>
            <div className="metric-row">
              <span className="text-muted">52W High</span>
              <span className="font-medium">{asset.high52 ? formatCurrency(asset.high52) : 'N/A'}</span>
            </div>
            <div className="metric-row">
              <span className="text-muted">52W Low</span>
              <span className="font-medium">{asset.low52 ? formatCurrency(asset.low52) : 'N/A'}</span>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
