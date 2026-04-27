/**
 * Global number formatting utility — max 2 decimal places everywhere.
 * - Whole numbers show no decimals.
 * - Prices include currency symbol and thousands separator.
 * - Percentages include % symbol.
 * - Large numbers use compact notation (M, B, T).
 */

export interface FormatOptions {
  style?: 'decimal' | 'percent' | 'compact';
  currency?: string; // e.g. 'USD'. If provided, formats as currency.
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
  prefix?: string;
  suffix?: string;
}

export function formatNumber(value: number | null | undefined, options: FormatOptions = {}): string {
  if (value === null || value === undefined || isNaN(value)) return 'N/A';

  const {
    style = 'decimal',
    currency,
    minimumFractionDigits,
    maximumFractionDigits = 2,
    prefix = '',
    suffix = '',
  } = options;

  // Determine decimal places: show 0 for whole numbers unless minimumFractionDigits is set
  const isWhole = Number.isInteger(value) && minimumFractionDigits === undefined;
  const minFrac = minimumFractionDigits ?? (isWhole ? 0 : 0);
  // We always cap at 2, but we want to show them if they exist
  const maxFrac = maximumFractionDigits;

  if (currency) {
    const formatted = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: isWhole ? 0 : 2,
      maximumFractionDigits: maxFrac,
    }).format(value);
    return `${prefix}${formatted}${suffix}`;
  }

  if (style === 'percent') {
    const formatted = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: minFrac,
      maximumFractionDigits: maxFrac,
    }).format(value);
    return `${prefix}${formatted}%${suffix}`;
  }

  if (style === 'compact') {
    const abs = Math.abs(value);
    const sign = value < 0 ? '-' : '';
    if (abs >= 1e12) {
      return `${prefix}${sign}${formatNumber(abs / 1e12, { maximumFractionDigits: 2 })}T${suffix}`;
    }
    if (abs >= 1e9) {
      return `${prefix}${sign}${formatNumber(abs / 1e9, { maximumFractionDigits: 2 })}B${suffix}`;
    }
    if (abs >= 1e6) {
      return `${prefix}${sign}${formatNumber(abs / 1e6, { maximumFractionDigits: 2 })}M${suffix}`;
    }
    if (abs >= 1e3) {
      return `${prefix}${sign}${formatNumber(abs / 1e3, { maximumFractionDigits: 2 })}K${suffix}`;
    }
  }

  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: minFrac,
    maximumFractionDigits: maxFrac,
  }).format(value);
  return `${prefix}${formatted}${suffix}`;
}

/** Shorthand: format as currency with 2 decimal places */
export function formatCurrency(value: number | null | undefined, currency = 'USD', conversionRate = 1): string {
  if (value === null || value === undefined || isNaN(value)) return 'N/A';
  const converted = value * conversionRate;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(converted);
}

/** Shorthand: format as percentage with up to 2 decimal places */
export function formatPercent(value: number | null | undefined, showSign = false): string {
  if (value === null || value === undefined || isNaN(value)) return 'N/A';
  const sign = showSign && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

/** Shorthand: compact large numbers (market cap, volume) */
export function formatCompact(value: number | null | undefined): string {
  return formatNumber(value, { style: 'compact' });
}
