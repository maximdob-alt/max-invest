import React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown } from 'lucide-react';
import './MetricCard.css';

interface MetricCardProps {
  title: string;
  value: string | number;
  change?: number;
  prefix?: string;
  suffix?: string;
  delay?: number;
}

export const MetricCard: React.FC<MetricCardProps> = ({ title, value, change, prefix = '', suffix = '', delay = 0 }) => {
  const isPositive = change !== undefined && change >= 0;
  
  return (
    <motion.div 
      className="metric-card glass-panel"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
    >
      <h3 className="metric-title text-muted">{title}</h3>
      <div className="metric-value-container">
        <span className="metric-value">{prefix}{value}{suffix}</span>
      </div>
      
      {change !== undefined && (
        <div className={`metric-change ${isPositive ? 'text-success bg-success' : 'text-danger bg-danger'}`}>
          {isPositive ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
          <span>{Math.abs(change)}%</span>
        </div>
      )}
    </motion.div>
  );
};
