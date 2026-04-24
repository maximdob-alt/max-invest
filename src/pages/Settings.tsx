import React from 'react';
import { motion } from 'framer-motion';
import { useAppContext } from '../store/AppContext';

export const Settings: React.FC = () => {
  const { currency, setCurrency, theme, setTheme } = useAppContext();

  return (
    <div className="page-container">
      <header className="page-header">
        <motion.h1 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
        >
          Settings
        </motion.h1>
        <motion.p 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="text-muted mt-1"
        >
          Customize your Max Invest experience.
        </motion.p>
      </header>

      <div className="settings-content" style={{ display: 'flex', flexDirection: 'column', gap: '2rem', maxWidth: '600px' }}>
        <motion.div 
          className="glass-panel" 
          style={{ padding: '2rem' }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <h2 style={{ marginBottom: '1.5rem', fontSize: '1.25rem' }}>Preferences</h2>
          
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Display Currency</label>
            <p className="text-muted" style={{ marginBottom: '1rem', fontSize: '0.875rem' }}>
              Select the currency used to display all portfolio values and charts. Note: We use static conversion rates for demonstration.
            </p>
            <select 
              value={currency} 
              onChange={(e) => setCurrency(e.target.value)}
              style={{ width: '100%', padding: '0.75rem', borderRadius: '4px' }}
            >
              <option value="USD">USD - US Dollar</option>
              <option value="CAD">CAD - Canadian Dollar</option>
              <option value="EUR">EUR - Euro</option>
            </select>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Theme</label>
            <p className="text-muted" style={{ marginBottom: '1rem', fontSize: '0.875rem' }}>
              Choose your preferred color theme.
            </p>
            <select 
              value={theme} 
              onChange={(e) => setTheme(e.target.value)}
              style={{ width: '100%', padding: '0.75rem', borderRadius: '4px' }}
            >
              <option value="default">Classic Navy & Beige</option>
              <option value="dark">Dark Mode</option>
              <option value="cool">Cool Tone</option>
            </select>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
