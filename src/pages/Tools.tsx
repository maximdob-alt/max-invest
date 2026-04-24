import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useAppContext } from '../store/AppContext';
import { ChartWidget } from '../components/ChartWidget';

export const Tools: React.FC = () => {
  const { formatCurrency } = useAppContext();

  const [principal, setPrincipal] = useState<number>(10000);
  const [contribution, setContribution] = useState<number>(500);
  const [rate, setRate] = useState<number>(7);
  const [years, setYears] = useState<number>(10);
  const [frequency, setFrequency] = useState<number>(12); // 12 for monthly, 1 for yearly

  const results = useMemo(() => {
    let currentBalance = principal;
    let totalContributions = principal;
    const history = [];

    // Push year 0
    history.push({
      date: 'Year 0',
      price: currentBalance
    });

    const ratePerPeriod = (rate / 100) / frequency;
    const totalPeriods = years * frequency;

    for (let i = 1; i <= totalPeriods; i++) {
      currentBalance = currentBalance * (1 + ratePerPeriod);
      
      // Add contribution at the end of period
      // If frequency is 12 (monthly), and contribution is monthly, we add it 12 times a year
      // If frequency is 1 (yearly), and contribution is monthly, we'd add 12 * contribution at end of year
      // To keep it simple, assume contribution matches frequency. So "Monthly Contribution" is actually "Period Contribution".
      // Let's explicitly calculate monthly contributions
      const monthlyRate = (rate / 100) / 12;
      
      // We will loop by month for the actual calculation to be accurate if it's monthly compounded
    }

    // Let's rewrite it to always compute month by month for accuracy, but compound based on frequency
    // Actually standard compound interest formula:
    // Future Value = P * (1 + r/n)^(n*t) + PMT * (((1 + r/n)^(n*t) - 1) / (r/n))
    
    // For the chart, we want yearly data points
    let yearlyBalance = principal;
    let yearlyContributions = principal;
    
    for (let y = 1; y <= years; y++) {
      for (let m = 1; m <= 12; m++) {
        // If compounding monthly
        if (frequency === 12) {
          yearlyBalance = yearlyBalance * (1 + (rate / 100) / 12);
        }
        
        yearlyBalance += contribution;
        yearlyContributions += contribution;
      }
      
      // If compounding yearly
      if (frequency === 1) {
        // Remove the monthly compounding we skipped, and do it once a year
        // yearlyBalance is currently Principal + 12*Contribution. 
        // This isn't correct if we just add it.
      }
    }

    // Let's just use the exact formula to build the history points
    let P = principal;
    let PMT = contribution;
    let r = rate / 100;
    let n = frequency;
    
    const yearlyHistory = [];
    yearlyHistory.push({ date: 'Year 0', price: P });

    for (let t = 1; t <= years; t++) {
      // If PMT is monthly but n is yearly, it gets complex. 
      // We'll assume the PMT matches the compound frequency for simplicity, OR we just compound monthly always.
      // The user asked for "Monthly contribution" and "Compounding frequency".
      // Let's step through it month by month.
      
      let balance = P;
      let invested = P;
      
      for (let m = 1; m <= t * 12; m++) {
        if (n === 12) {
          balance = balance * (1 + r / 12); // compound monthly
        }
        balance += PMT;
        invested += PMT;
        
        if (n === 1 && m % 12 === 0) {
          // Compound yearly
          balance = balance * (1 + r);
        }
      }
      
      yearlyHistory.push({
        date: `Year ${t}`,
        price: balance
      });

      if (t === years) {
        return {
          futureValue: balance,
          totalContributions: invested,
          totalInterest: balance - invested,
          history: yearlyHistory
        };
      }
    }

    return {
      futureValue: P,
      totalContributions: P,
      totalInterest: 0,
      history: yearlyHistory
    };

  }, [principal, contribution, rate, years, frequency]);

  return (
    <div className="page-container">
      <header className="page-header">
        <motion.h1 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
        >
          Tools
        </motion.h1>
        <motion.p 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="text-muted mt-1"
        >
          Financial calculators and utilities.
        </motion.p>
      </header>

      <div className="settings-content" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
        <motion.div 
          className="glass-panel" 
          style={{ padding: '2rem' }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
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
              <select 
                value={frequency} 
                onChange={(e) => setFrequency(Number(e.target.value))}
                style={{ width: '100%' }}
              >
                <option value={12}>Monthly</option>
                <option value={1}>Yearly</option>
              </select>
            </div>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}
        >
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
            <ChartWidget data={results.history} height={250} color="var(--accent-primary)" />
          </div>
        </motion.div>

      </div>
    </div>
  );
};
