import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { useAppContext } from '../store/AppContext';
import { AssetTable } from '../components/AssetTable';
import { useScrollAnimation } from '../utils/useScrollAnimation';
import './Portfolio.css';

export const Portfolio: React.FC = () => {
  const { portfolio, addPortfolioItem, isLoading } = useAppContext();
  const scrollRef = useScrollAnimation(100);
  
  const [ticker, setTicker] = useState('');
  const [shares, setShares] = useState('');
  const [buyPrice, setBuyPrice] = useState('');
  const [error, setError] = useState('');

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticker) return;
    
    setError('');
    try {
      await addPortfolioItem({
        ticker,
        shares: Number(shares) || 0,
        buyPrice: Number(buyPrice) || 0
      });
      setTicker('');
      setShares('');
      setBuyPrice('');
    } catch (err: any) {
      setError(err.message || 'Failed to add holding.');
    }
  };

  return (
    <div className="page-container" ref={scrollRef}>
      <header className="page-header">
        <div>
          <motion.h1 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
          >
            Portfolio Management
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="text-muted mt-1"
          >
            Manage your holdings and track performance.
          </motion.p>
        </div>
      </header>

      <div className="add-holding-section glass-panel scroll-reveal">
        <h2 className="section-title">Add New Holding</h2>
        <form className="add-holding-form" onSubmit={handleAddSubmit}>
          <div className="form-group">
            <label>Ticker Symbol</label>
            <input 
              type="text" 
              placeholder="e.g. AAPL" 
              value={ticker} 
              onChange={e => setTicker(e.target.value.toUpperCase())}
              required
            />
          </div>
          <div className="form-group">
            <label>Shares</label>
            <input 
              type="number" 
              placeholder="0.0" 
              step="any"
              value={shares} 
              onChange={e => setShares(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label>Buy Price (Optional)</label>
            <input 
              type="number" 
              placeholder="0.00" 
              step="any"
              value={buyPrice} 
              onChange={e => setBuyPrice(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-primary form-submit-btn" disabled={isLoading}>
            {isLoading ? 'Adding...' : <><Plus size={18} /> Add to Portfolio</>}
          </button>
        </form>
        {error && <div className="text-danger mt-1">{error}</div>}
      </div>

      <div className="holdings-section scroll-reveal">
        <h2 className="section-title">Your Holdings</h2>
        <AssetTable assets={portfolio} isPortfolio={true} />
      </div>
    </div>
  );
};
