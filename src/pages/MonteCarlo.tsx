import React, { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { TrendingUp, AlertCircle, Play, Loader } from 'lucide-react';
import { stockApi } from '../api/stockApi';
import { useAppContext } from '../store/AppContext';
import { formatCompact, formatPercent } from '../utils/formatNumber';
import './MonteCarlo.css';

interface SimResult {
  year: number;
  p10: number;
  p50: number;
  p90: number;
  initial: number;
}

interface SummaryStats {
  median: number;
  best: number;
  worst: number;
  probProfit: number;
  annualizedReturn: number;
  annualizedVol: number;
}

function percentile(sorted: number[], p: number): number {
  const idx = Math.max(0, Math.floor((p / 100) * sorted.length) - 1);
  return sorted[idx];
}

/** Box-Muller transform: standard normal random number */
function randn(): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function runSimulations(
  initialValue: number,
  mu: number,       // annualized log return
  sigma: number,    // annualized volatility
  years: number,
  nSim: number,
): { paths: number[][]; yearlyPercentiles: SimResult[] } {
  const dt = 1 / 252; // daily steps
  const steps = Math.round(years * 252);

  const finalValues: number[] = [];
  // Store each simulation's yearly snapshots
  const yearlySnapshots: number[][] = Array.from({ length: years + 1 }, () =>
    Array(nSim).fill(0),
  );

  for (let s = 0; s < nSim; s++) {
    let price = initialValue;
    yearlySnapshots[0][s] = price;

    for (let t = 1; t <= steps; t++) {
      const z = randn();
      price = price * Math.exp((mu - 0.5 * sigma * sigma) * dt + sigma * Math.sqrt(dt) * z);
      // Record at each year boundary
      const yearIdx = Math.round(t / 252);
      if (t === Math.round(yearIdx * 252) && yearIdx <= years) {
        yearlySnapshots[yearIdx][s] = price;
      }
    }
    finalValues.push(price);
  }

  // Build percentile curves
  const yearlyPercentiles: SimResult[] = yearlySnapshots.map((snapshot, year) => {
    const sorted = [...snapshot].filter(v => v > 0).sort((a, b) => a - b);
    if (sorted.length === 0) return { year, p10: initialValue, p50: initialValue, p90: initialValue, initial: initialValue };
    return {
      year,
      p10: Math.round(percentile(sorted, 10) * 100) / 100,
      p50: Math.round(percentile(sorted, 50) * 100) / 100,
      p90: Math.round(percentile(sorted, 90) * 100) / 100,
      initial: initialValue,
    };
  });

  return { paths: [], yearlyPercentiles };
}

export const MonteCarlo: React.FC = () => {
  const { formatCurrency } = useAppContext();

  const [ticker, setTicker]         = useState('AAPL');
  const [amount, setAmount]         = useState(10000);
  const [years, setYears]           = useState(10);
  const [nSim, setNSim]             = useState(1000);

  const [running, setRunning]       = useState(false);
  const [error, setError]           = useState('');
  const [results, setResults]       = useState<SimResult[] | null>(null);
  const [stats, setStats]           = useState<SummaryStats | null>(null);

  const runSimulation = useCallback(async () => {
    setRunning(true);
    setError('');
    setResults(null);
    setStats(null);

    try {
      // Fetch 1Y of daily prices
      const data = await stockApi.getHistoricalData(ticker.toUpperCase(), '1Y');
      if (data.s === 'no_data' || !data.c || data.c.length < 30) {
        throw new Error(`Not enough historical data for ${ticker.toUpperCase()}. Try a different ticker.`);
      }

      // Filter nulls
      const closes = (data.c as (number | null)[]).filter((v): v is number => v !== null && v !== undefined);
      if (closes.length < 30) throw new Error('Insufficient price data to estimate volatility.');

      // Compute daily log returns
      const logReturns: number[] = [];
      for (let i = 1; i < closes.length; i++) {
        if (closes[i] > 0 && closes[i - 1] > 0) {
          logReturns.push(Math.log(closes[i] / closes[i - 1]));
        }
      }

      const meanReturn = logReturns.reduce((s, r) => s + r, 0) / logReturns.length;
      const variance   = logReturns.reduce((s, r) => s + Math.pow(r - meanReturn, 2), 0) / logReturns.length;
      const dailySigma = Math.sqrt(variance);

      // Annualize
      const mu    = meanReturn * 252;
      const sigma = dailySigma * Math.sqrt(252);

      const simCount = Math.min(nSim, 5000);

      // Run sims in a timeout to allow UI to update
      await new Promise<void>((resolve) => {
        setTimeout(() => {
          const { yearlyPercentiles } = runSimulations(amount, mu, sigma, years, simCount);
          setResults(yearlyPercentiles);

          const lastYear = yearlyPercentiles[yearlyPercentiles.length - 1];

          // Estimate probability of profit using a normal approximation
          // (since we can't easily re-access all final values from the closure)
          const logMean = Math.log(amount) + (mu - 0.5 * sigma * sigma) * years;
          const logStd  = sigma * Math.sqrt(years);
          // P(S_T > S_0) = P(Z > -logMean/logStd) but logMean already includes ln(S0)
          // P(profit) = Φ((logMean - ln(S0)) / logStd)
          const zScore = (logMean - Math.log(amount)) / logStd;
          // Approximation of standard normal CDF
          const probProfit = 0.5 * (1 + erf(zScore / Math.sqrt(2)));

          setStats({
            median: lastYear.p50,
            best:   lastYear.p90,
            worst:  lastYear.p10,
            probProfit: Math.min(0.999, Math.max(0.001, probProfit)),
            annualizedReturn: mu * 100,
            annualizedVol: sigma * 100,
          });
          resolve();
        }, 50);
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Simulation failed. Please try again.';
      setError(msg);
    } finally {
      setRunning(false);
    }
  }, [ticker, amount, years, nSim, formatCurrency]);

  return (
    <div className="monte-carlo">
      <div className="mc-inputs glass-panel">
        <h2 style={{ marginBottom: '1.5rem', fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <TrendingUp size={20} />
          Monte Carlo Simulation
        </h2>

        <div className="mc-form">
          <div className="mc-field">
            <label>Ticker Symbol</label>
            <input
              type="text"
              value={ticker}
              onChange={(e) => setTicker(e.target.value.toUpperCase())}
              placeholder="e.g. AAPL"
              style={{ width: '100%' }}
            />
          </div>
          <div className="mc-field">
            <label>Investment Amount ($)</label>
            <input
              type="number"
              value={amount}
              min={100}
              onChange={(e) => setAmount(Math.max(100, Number(e.target.value)))}
              style={{ width: '100%' }}
            />
          </div>
          <div className="mc-field">
            <label>Time Horizon (years)</label>
            <input
              type="number"
              value={years}
              min={1}
              max={30}
              onChange={(e) => setYears(Math.min(30, Math.max(1, Number(e.target.value))))}
              style={{ width: '100%' }}
            />
          </div>
          <div className="mc-field">
            <label>Simulations (max 5,000)</label>
            <input
              type="number"
              value={nSim}
              min={100}
              max={5000}
              step={100}
              onChange={(e) => setNSim(Math.min(5000, Math.max(100, Number(e.target.value))))}
              style={{ width: '100%' }}
            />
          </div>
        </div>

        <button
          className="btn-primary mc-run-btn"
          onClick={runSimulation}
          disabled={running || !ticker}
        >
          {running ? (
            <><Loader size={16} className="spinning" /> Running…</>
          ) : (
            <><Play size={16} /> Run Simulation</>
          )}
        </button>

        {error && (
          <div className="mc-error">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <p className="mc-disclaimer">
          Uses 1-year historical returns and volatility. Geometric Brownian Motion model. Not financial advice.
        </p>
      </div>

      {/* Results */}
      {results && stats && (
        <motion.div
          className="mc-results"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {/* Stats */}
          <div className="mc-stats glass-panel">
            <h3 style={{ marginBottom: '1rem', fontSize: '1rem' }}>
              {ticker} — {years}-Year Projection ({nSim.toLocaleString()} simulations)
            </h3>
            <div className="mc-stat-grid">
              <div className="mc-stat">
                <span className="text-muted text-sm">Median Outcome (P50)</span>
                <span className="mc-stat-value">{formatCurrency(stats.median)}</span>
                <span className="text-muted text-sm">
                  {stats.median >= amount ? '+' : ''}{((stats.median - amount) / amount * 100).toFixed(2)}% vs invested
                </span>
              </div>
              <div className="mc-stat">
                <span className="text-muted text-sm">Best Case (P90)</span>
                <span className="mc-stat-value text-success">{formatCurrency(stats.best)}</span>
                <span className="text-muted text-sm">
                  +{((stats.best - amount) / amount * 100).toFixed(2)}%
                </span>
              </div>
              <div className="mc-stat">
                <span className="text-muted text-sm">Worst Case (P10)</span>
                <span className="mc-stat-value text-danger">{formatCurrency(stats.worst)}</span>
                <span className="text-muted text-sm">
                  {((stats.worst - amount) / amount * 100).toFixed(2)}%
                </span>
              </div>
              <div className="mc-stat">
                <span className="text-muted text-sm">Probability of Profit</span>
                <span className={`mc-stat-value ${stats.probProfit >= 0.5 ? 'text-success' : 'text-danger'}`}>
                  {formatPercent(stats.probProfit * 100)}
                </span>
                <span className="text-muted text-sm">
                  Avg return {formatCompact(stats.annualizedReturn)}% / yr · Vol {formatCompact(stats.annualizedVol)}%
                </span>
              </div>
            </div>
          </div>

          {/* Fan Chart */}
          <div className="mc-chart glass-panel">
            <h3 style={{ marginBottom: '1rem', fontSize: '1rem' }}>Projection Fan Chart</h3>
            <div className="mc-chart-legend">
              <span className="legend-item" style={{ color: 'var(--success)' }}>■ P90 (Best)</span>
              <span className="legend-item" style={{ color: 'var(--accent-primary)' }}>■ P50 (Median)</span>
              <span className="legend-item" style={{ color: 'var(--danger)' }}>■ P10 (Worst)</span>
              <span className="legend-item" style={{ color: 'var(--text-muted)' }}>— Initial</span>
            </div>
            <ResponsiveContainer width="100%" height={350}>
              <LineChart data={results} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="0"
                  vertical={false}
                  stroke="var(--border-color)"
                  opacity={0.15}
                />
                <XAxis
                  dataKey="year"
                  tickFormatter={(v) => `Yr ${v}`}
                  tick={{ fill: 'var(--text-primary)', fontSize: 11, fontWeight: 600 }}
                  axisLine={{ stroke: 'var(--border-color)' }}
                  tickLine={{ stroke: 'var(--border-color)' }}
                />
                <YAxis
                  tickFormatter={(v) => formatCompact(v)}
                  tick={{ fill: 'var(--text-primary)', fontSize: 11, fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-color)',
                    borderRadius: '0',
                    boxShadow: '4px 4px 0 0 var(--border-color)',
                    fontWeight: 600,
                  }}
                  formatter={(value: any, name: any) => [
                    typeof value === 'number' ? formatCurrency(value) : String(value),
                    name === 'p90' ? 'Best (P90)' : name === 'p50' ? 'Median (P50)' : name === 'p10' ? 'Worst (P10)' : (name || ''),
                  ]}
                  labelFormatter={(v) => `Year ${v}`}
                />
                <ReferenceLine
                  y={amount}
                  stroke="var(--text-muted)"
                  strokeDasharray="4 4"
                  label={{ value: 'Initial', fill: 'var(--text-muted)', fontSize: 11 }}
                />
                <Line
                  type="monotone"
                  dataKey="p90"
                  stroke="var(--success)"
                  strokeWidth={2.5}
                  dot={false}
                  strokeDasharray="0"
                />
                <Line
                  type="monotone"
                  dataKey="p50"
                  stroke="var(--accent-primary)"
                  strokeWidth={3}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="p10"
                  stroke="var(--danger)"
                  strokeWidth={2.5}
                  dot={false}
                  strokeDasharray="0"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      )}
    </div>
  );
};

/** Approximate error function (Horner's method) for normal CDF computation */
function erf(x: number): number {
  const a1 =  0.254829592;
  const a2 = -0.284496736;
  const a3 =  1.421413741;
  const a4 = -1.453152027;
  const a5 =  1.061405429;
  const p  =  0.3275911;
  const sign = x >= 0 ? 1 : -1;
  const absX = Math.abs(x);
  const t = 1.0 / (1.0 + p * absX);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);
  return sign * y;
}

