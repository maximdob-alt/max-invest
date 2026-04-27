import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Calculator, TrendingUp } from 'lucide-react';
import { useAppContext } from '../store/AppContext';
import { ChartWidget } from '../components/ChartWidget';
import { MonteCarlo } from './MonteCarlo';

type ToolTab = 'compound' | 'montecarlo';

export const Tools: React.FC = () => {
  const { formatCurrency } = useAppContext();
  const [activeTab, setActiveTab] = useState<ToolTab>('compound');

  const [principal,    setPrincipal]    = useState<number>(10000);
  const [contribution, setContribution] = useState<number>(500);
  const [rate,         setRate]         = useState<number>(7);
  const [years,        setYears]        = useState<number>(10);
  const [frequency,    setFrequency]    = useState<number>(12);

  const results = useMemo(() => {
    let P   = principal;
    let PMT = contribution;
    let r   = rate / 100;
    let n   = frequency;

    const yearlyHistory: { date: string; price: number }[] = [];
    yearlyHistory.push({ date: 'Year 0', price: P });

    for (let t = 1; t <= years; t++) {
      let balance  = P;
      let invested = P;

      for (let m = 1; m <= t * 12; m++) {
        if (n === 12) {
          balance = balance * (1 + r / 12);
        }
        balance  += PMT;
        invested += PMT;

        if (n === 1 && m % 12 === 0) {
          balance = balance * (1 + r);
        }
      }

      yearlyHistory.push({ date: `Year ${t}`, price: balance });

      if (t === years) {
        return {
          futureValue:        balance,
          totalContributions: invested,
          totalInterest:      balance - invested,
          history:            yearlyHistory,
        };
      }
    }

    return {
      futureValue:        P,
      totalContributions: P,
      totalInterest:      0,
      history:            yearlyHistory,
    };
  }, [principal, contribution, rate, years, frequency]);

  const tabs: { id: ToolTab; label: string; icon: React.ReactNode }[] = [
    { id: 'compound',    label: 'Compound Interest',    icon: <Calculator size={16} /> },
    { id: 'montecarlo',  label: 'Monte Carlo Simulation', icon: <TrendingUp size={16} /> },
  ];

  return (
    <div className="page-container">
      <header className="page-header">
        <motion.h1 initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
          Tools
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="text-muted mt-1"
        >
          Financial calculators and simulation tools.
        </motion.p>
      </header>

      {/* Tab Bar */}
      <div className="tools-tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={`tools-tab ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Compound Interest Calculator */}
      {activeTab === 'compound' && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="settings-content"
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}
        >
          <div className="glass-panel" style={{ padding: '2rem' }}>
            <h2 style={{ marginBottom: '1.5rem', fontSize: '1.25rem' }}>Compound Interest Calculator</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Initial Amount</label>
                <input
                  type="number"
                  value={principal}
                  onChange={(e) => setPrincipal(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Monthly Contribution</label>
                <input
                  type="number"
                  value={contribution}
                  onChange={(e) => setContribution(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Annual Interest Rate (%)</label>
                <input
                  type="number"
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Years to Grow</label>
                <input
                  type="number"
                  value={years}
                  onChange={(e) => setYears(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Compounding Frequency</label>
                <select value={frequency} onChange={(e) => setFrequency(Number(e.target.value))} style={{ width: '100%' }}>
                  <option value={12}>Monthly</option>
                  <option value={1}>Yearly</option>
                </select>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <div className="glass-panel" style={{ padding: '2rem' }}>
              <h2 style={{ marginBottom: '1.5rem', fontSize: '1.25rem' }}>Results</h2>
              <div style={{ marginBottom: '1.5rem' }}>
                <div className="text-muted" style={{ marginBottom: '0.25rem' }}>Future Value</div>
                <div style={{ fontSize: '2.5rem', fontWeight: 700, color: 'var(--accent-primary)' }}>
                  {formatCurrency(results.futureValue)}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                <div>
                  <div className="text-muted" style={{ fontSize: '0.875rem' }}>Total Contributions</div>
                  <div style={{ fontWeight: 600 }}>{formatCurrency(results.totalContributions)}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="text-muted" style={{ fontSize: '0.875rem' }}>Total Interest Earned</div>
                  <div style={{ fontWeight: 600, color: 'var(--success)' }}>+{formatCurrency(results.totalInterest)}</div>
                </div>
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '1.5rem' }}>
              <h3 style={{ marginBottom: '1rem', fontSize: '1rem' }}>Growth Over Time</h3>
              <ChartWidget
                data={results.history}
                height={250}
                color="var(--accent-primary)"
                gradientId="compoundGradient"
              />
            </div>
          </div>
        </motion.div>
      )}

      {/* Monte Carlo Simulation */}
      {activeTab === 'montecarlo' && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <MonteCarlo />
        </motion.div>
      )}

      {/* Tab styles — injected inline to avoid extra CSS file dependency */}
      <style>{`
        .tools-tabs {
          display: flex;
          gap: 0.25rem;
          background: var(--bg-secondary);
          border: 1px solid var(--border-color);
          padding: 0.25rem;
          width: fit-content;
          box-shadow: 2px 2px 0 0 var(--border-color);
        }
        .tools-tab {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.5rem 1.25rem;
          font-weight: 700;
          font-size: 0.875rem;
          color: var(--text-secondary);
          transition: all 0.15s ease;
          cursor: pointer;
          background: none;
          border: none;
          font-family: inherit;
        }
        .tools-tab:hover { color: var(--text-primary); background: var(--bg-tertiary); }
        .tools-tab.active {
          background: var(--accent-primary);
          color: var(--bg-secondary);
          border: 1px solid var(--border-color);
        }
      `}</style>
    </div>
  );
};
