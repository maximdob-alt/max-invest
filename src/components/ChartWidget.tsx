import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useAppContext } from '../store/AppContext';

import './ChartWidget.css';

interface ChartWidgetProps {
  data: { date: string; price: number }[];
  title?: string;
  color?: string;
  height?: number;
}

export const ChartWidget: React.FC<ChartWidgetProps> = ({ 
  data, 
  title, 
  color = '#6366f1',
  height = 300 
}) => {
  const { formatCurrency } = useAppContext();

  return (
    <div className="chart-widget glass-panel">
      {title && <h3 className="chart-title">{title}</h3>}
      <div style={{ height: `${height}px`, width: '100%' }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.3}/>
                <stop offset="95%" stopColor={color} stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="0" vertical={false} stroke="var(--border-color)" opacity={0.2} />
            <XAxis 
              dataKey="date" 
              axisLine={{ stroke: 'var(--border-color)' }}
              tickLine={{ stroke: 'var(--border-color)' }}
              tick={{ fill: 'var(--text-primary)', fontSize: 12, fontWeight: 600 }}
              minTickGap={30}
            />
            <YAxis 
              axisLine={false} 
              tickLine={false} 
              tick={{ fill: 'var(--text-primary)', fontSize: 12, fontWeight: 600 }}
              tickFormatter={(value) => formatCurrency(value)}
              domain={['auto', 'auto']}
            />
            <Tooltip 
              contentStyle={{ 
                backgroundColor: 'var(--bg-secondary)', 
                borderColor: 'var(--border-color)',
                borderRadius: '0',
                boxShadow: '4px 4px 0 0 var(--border-color)',
                color: 'var(--text-primary)',
                fontWeight: 600
              }}
              itemStyle={{ color: color }}
              labelStyle={{ color: 'var(--text-secondary)' }}
              formatter={(value: any, name: string, props: any) => {
                if (name === 'price') {
                  const change = props.payload.change;
                  if (change !== undefined) {
                    const changeStr = change >= 0 ? `+${change.toFixed(2)}%` : `${change.toFixed(2)}%`;
                    return [`${formatCurrency(Number(value))} (${changeStr})`, 'Value'];
                  }
                  return [`${formatCurrency(Number(value))}`, 'Value'];
                }
                return [value, name];
              }}
            />
            <Area 
              type="monotone" 
              dataKey="price"  
              stroke={color} 
              strokeWidth={3}
              fillOpacity={1} 
              fill="url(#colorPrice)" 
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
