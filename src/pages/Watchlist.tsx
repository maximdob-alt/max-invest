import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { useAppContext } from '../store/AppContext';
import { AssetTable } from '../components/AssetTable';
import { useScrollAnimation } from '../utils/useScrollAnimation';

export const Watchlist: React.FC = () => {
  const { watchlist, addWatchlistItem, isLoading } = useAppContext();
  const scrollRef = useScrollAnimation(100);
  const [ticker, setTicker] = useState('');
  const [error, setError] = useState('');

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticker) return;
    
    setError('');
    try {
      await addWatchlistItem(ticker);
      setTicker('');
    } catch (err: any) {
      setError(err.message || 'Failed to add ticker to watchlist.');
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
            Watchlist
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="text-muted mt-1"
          >
            Track potential investment opportunities.
          </motion.p>
        </div>
      </header>

      <div className="add-holding-section glass-panel scroll-reveal">
        <h2 className="section-title">Add Ticker</h2>
        <form className="add-holding-form" onSubmit={handleAddSubmit}>
          <div className="form-group">
            <label>Ticker Symbol</label>
            <input 
              type="text" 
              placeholder="e.g. MSFT" 
              value={ticker} 
              onChange={e => setTicker(e.target.value.toUpperCase())}
              required
            />
          </div>
          <button type="submit" className="btn-primary form-submit-btn" disabled={isLoading}>
            {isLoading ? 'Adding...' : <><Plus size={18} /> Add to Watchlist</>}
          </button>
        </form>
        {error && <div className="text-danger mt-1">{error}</div>}
      </div>

      <div className="holdings-section scroll-reveal">
        <AssetTable assets={watchlist} isPortfolio={false} />
      </div>
    </div>
  );
};
