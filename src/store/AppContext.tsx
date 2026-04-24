import React, { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { stockApi } from '../api/stockApi';

export interface PortfolioItem {
  ticker: string;
  name: string;
  shares: number;
  buyPrice: number;
  currentPrice: number;
  previousClose: number;
  changePercent: number;
  volume: number;
  high52: number;
  low52: number;
}

export interface WatchlistItem {
  ticker: string;
  name: string;
  currentPrice: number;
  previousClose: number;
  changePercent: number;
  volume: number;
  high52: number;
  low52: number;
}

interface AppContextType {
  portfolio: PortfolioItem[];
  watchlist: WatchlistItem[];
  currency: string;
  theme: string;
  setCurrency: (c: string) => void;
  setTheme: (t: string) => void;
  formatCurrency: (value: number) => string;
  addPortfolioItem: (item: { ticker: string; shares: number; buyPrice: number }) => Promise<void>;
  editPortfolioItem: (ticker: string, shares: number, buyPrice: number) => void;
  removePortfolioItem: (ticker: string) => void;
  addWatchlistItem: (ticker: string) => Promise<void>;
  removeWatchlistItem: (ticker: string) => void;
  refreshData: () => Promise<void>;
  isLoading: boolean;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>(() => {
    const saved = localStorage.getItem('maxinvest_portfolio');
    return saved ? JSON.parse(saved) : [];
  });

  const [watchlist, setWatchlist] = useState<WatchlistItem[]>(() => {
    const saved = localStorage.getItem('maxinvest_watchlist');
    return saved ? JSON.parse(saved) : [];
  });

  const [currency, setCurrency] = useState<string>(() => {
    return localStorage.getItem('maxinvest_currency') || 'USD';
  });

  const [theme, setTheme] = useState<string>(() => {
    return localStorage.getItem('maxinvest_theme') || 'default';
  });

  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('maxinvest_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('maxinvest_currency', currency);
  }, [currency]);

  useEffect(() => {
    localStorage.setItem('maxinvest_portfolio', JSON.stringify(portfolio));
  }, [portfolio]);

  useEffect(() => {
    localStorage.setItem('maxinvest_watchlist', JSON.stringify(watchlist));
  }, [watchlist]);

  const fetchAssetInfo = async (ticker: string) => {
    try {
      const symbol = ticker.toUpperCase();
      const quoteAndProfile = await stockApi.getQuoteAndProfile(symbol);
      
      return { 
        currentPrice: quoteAndProfile.c, 
        previousClose: quoteAndProfile.pc,
        changePercent: quoteAndProfile.dp, 
        name: quoteAndProfile.name,
        ticker: quoteAndProfile.ticker,
        volume: quoteAndProfile.volume,
        high52: quoteAndProfile.high52,
        low52: quoteAndProfile.low52
      };
    } catch (error) {
      console.error('Error fetching asset info:', error);
      throw error;
    }
  };

  const addPortfolioItem = async ({ ticker, shares, buyPrice }: { ticker: string; shares: number; buyPrice: number }) => {
    setIsLoading(true);
    try {
      const info = await fetchAssetInfo(ticker);
      setPortfolio(prev => {
        const existing = prev.find(p => p.ticker === info.ticker);
        if (existing) {
          // If already exists, you might want to update or throw error. We'll just update here or ignore.
          return prev.map(p => p.ticker === info.ticker ? { ...p, shares, buyPrice, currentPrice: info.currentPrice, previousClose: info.previousClose, changePercent: info.changePercent, volume: info.volume, high52: info.high52, low52: info.low52 } : p);
        }
        return [...prev, { ticker: info.ticker, name: info.name, shares, buyPrice, currentPrice: info.currentPrice, previousClose: info.previousClose, changePercent: info.changePercent, volume: info.volume, high52: info.high52, low52: info.low52 }];
      });
    } finally {
      setIsLoading(false);
    }
  };

  const editPortfolioItem = (ticker: string, shares: number, buyPrice: number) => {
    setPortfolio(prev => prev.map(p => p.ticker === ticker ? { ...p, shares, buyPrice } : p));
  };

  const removePortfolioItem = (ticker: string) => {
    setPortfolio(prev => prev.filter(p => p.ticker !== ticker));
  };

  const addWatchlistItem = async (ticker: string) => {
    setIsLoading(true);
    try {
      const info = await fetchAssetInfo(ticker);
      setWatchlist(prev => {
        if (prev.find(w => w.ticker === info.ticker)) return prev;
        return [...prev, { ticker: info.ticker, name: info.name, currentPrice: info.currentPrice, previousClose: info.previousClose, changePercent: info.changePercent, volume: info.volume, high52: info.high52, low52: info.low52 }];
      });
    } finally {
      setIsLoading(false);
    }
  };

  const removeWatchlistItem = (ticker: string) => {
    setWatchlist(prev => prev.filter(w => w.ticker !== ticker));
  };

  const refreshData = async () => {
    setIsLoading(true);
    try {
      const updatePortfolio = Promise.all(portfolio.map(async p => {
        try {
          const data = await stockApi.getQuoteAndProfile(p.ticker);
          return { ...p, currentPrice: data.c, previousClose: data.pc, changePercent: data.dp, volume: data.volume, high52: data.high52, low52: data.low52 };
        } catch { return p; } // Keep old data on failure
      }));
      const updateWatchlist = Promise.all(watchlist.map(async w => {
        try {
          const data = await stockApi.getQuoteAndProfile(w.ticker);
          return { ...w, currentPrice: data.c, previousClose: data.pc, changePercent: data.dp, volume: data.volume, high52: data.high52, low52: data.low52 };
        } catch { return w; }
      }));

      const [newPortfolio, newWatchlist] = await Promise.all([updatePortfolio, updateWatchlist]);
      setPortfolio(newPortfolio);
      setWatchlist(newWatchlist);
    } catch (error) {
      console.error("Failed to refresh data", error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatCurrency = (value: number) => {
    // Basic static conversion rates
    const rates: Record<string, number> = {
      USD: 1,
      CAD: 1.35,
      EUR: 0.92
    };
    
    const rate = rates[currency] || 1;
    const converted = value * rate;

    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(converted);
  };

  return (
    <AppContext.Provider value={{
      portfolio, watchlist, currency, theme, setCurrency, setTheme, formatCurrency,
      addPortfolioItem, editPortfolioItem, removePortfolioItem,
      addWatchlistItem, removeWatchlistItem, refreshData, isLoading
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (context === undefined) throw new Error('useAppContext must be used within AppProvider');
  return context;
};
