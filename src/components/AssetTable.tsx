import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Eye, Edit2, Trash2, Check, X } from 'lucide-react';
import { useAppContext } from '../store/AppContext';
import './AssetTable.css';

interface AssetTableProps {
  assets: any[]; // Works for both PortfolioItem and WatchlistItem
  isPortfolio?: boolean;
}

export const AssetTable: React.FC<AssetTableProps> = ({ assets, isPortfolio = false }) => {
  const navigate = useNavigate();
  const { editPortfolioItem, removePortfolioItem, removeWatchlistItem, formatCurrency } = useAppContext();
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editShares, setEditShares] = useState<number>(0);
  const [editBuyPrice, setEditBuyPrice] = useState<number>(0);

  const handleEditClick = (e: React.MouseEvent, asset: any) => {
    e.stopPropagation();
    setEditingId(asset.ticker);
    setEditShares(asset.shares || 0);
    setEditBuyPrice(asset.buyPrice || 0);
  };

  const handleSaveEdit = (e: React.MouseEvent, ticker: string) => {
    e.stopPropagation();
    editPortfolioItem(ticker, editShares, editBuyPrice);
    setEditingId(null);
  };

  const handleCancelEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(null);
  };

  const handleDelete = (e: React.MouseEvent, ticker: string) => {
    e.stopPropagation();
    if (isPortfolio) {
      removePortfolioItem(ticker);
    } else {
      removeWatchlistItem(ticker);
    }
  };

  return (
    <div className="table-container glass-panel">
      <table className="asset-table">
        <thead>
          <tr>
            <th>Asset</th>
            <th>Price</th>
            <th>24h Change</th>
            {isPortfolio && <th>Shares</th>}
            {isPortfolio && <th>Total Value</th>}
            {isPortfolio && <th>P/L</th>}
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {assets.map((asset, index) => {
            const isPositive = asset.changePercent >= 0;
            const totalValue = isPortfolio ? asset.currentPrice * (asset.shares || 0) : 0;
            const totalCost = isPortfolio ? (asset.buyPrice || 0) * (asset.shares || 0) : 0;
            const pl = totalValue - totalCost;
            const isPlPositive = pl >= 0;
            const isEditing = editingId === asset.ticker;
            
            return (
              <motion.tr 
                key={asset.ticker}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2, delay: index * 0.05 }}
                onClick={() => !isEditing && navigate(`/asset/${asset.ticker}`)}
                className="table-row"
              >
                <td>
                  <div className="asset-info">
                    <div className="asset-avatar">{asset.ticker.substring(0, 1)}</div>
                    <div>
                      <div className="asset-ticker">{asset.ticker}</div>
                      <div className="asset-name text-muted">{asset.name}</div>
                    </div>
                  </div>
                </td>
                <td className="font-medium">{formatCurrency(asset.currentPrice || 0)}</td>
                <td>
                  <div className={`change-badge ${isPositive ? 'text-success bg-success' : 'text-danger bg-danger'}`}>
                    {isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                    {Math.abs(asset.changePercent)?.toFixed(2)}%
                  </div>
                  {isPortfolio && (
                    <div className={`text-sm mt-1 font-medium ${isPositive ? 'text-success' : 'text-danger'}`}>
                      {isPositive ? '+' : '-'}{formatCurrency(Math.abs((asset.currentPrice - (asset.previousClose || asset.currentPrice)) * (asset.shares || 0)))} Today
                    </div>
                  )}
                </td>
                
                {isPortfolio && (
                  <>
                    <td>
                      {isEditing ? (
                        <input 
                          type="number" 
                          value={editShares} 
                          onChange={(e) => setEditShares(Number(e.target.value))}
                          className="edit-input"
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        asset.shares
                      )}
                    </td>
                    <td className="font-medium">
                      {isEditing ? (
                        <input 
                          type="number" 
                          value={editBuyPrice} 
                          onChange={(e) => setEditBuyPrice(Number(e.target.value))}
                          className="edit-input"
                          placeholder="Buy Price"
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        formatCurrency(totalValue)
                      )}
                    </td>
                    <td>
                      {!isEditing && (
                        <div className={`font-bold ${isPlPositive ? 'text-success' : 'text-danger'}`}>
                          {isPlPositive ? '+' : ''}{formatCurrency(pl)}
                        </div>
                      )}
                    </td>
                  </>
                )}

                <td>
                  <div className="action-buttons">
                    {isEditing ? (
                      <>
                        <button className="action-btn success-btn" onClick={(e) => handleSaveEdit(e, asset.ticker)}>
                          <Check size={18} />
                        </button>
                        <button className="action-btn danger-btn" onClick={handleCancelEdit}>
                          <X size={18} />
                        </button>
                      </>
                    ) : (
                      <>
                        <button 
                          className="action-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/asset/${asset.ticker}`);
                          }}
                        >
                          <Eye size={18} />
                        </button>
                        {isPortfolio && (
                          <button className="action-btn edit-btn" onClick={(e) => handleEditClick(e, asset)}>
                            <Edit2 size={18} />
                          </button>
                        )}
                        <button className="action-btn danger-btn" onClick={(e) => handleDelete(e, asset.ticker)}>
                          <Trash2 size={18} />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </motion.tr>
            );
          })}
        </tbody>
      </table>
      {assets.length === 0 && (
        <div className="empty-state">No assets to display</div>
      )}
    </div>
  );
};
