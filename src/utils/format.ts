import type { Account, RecurringFrequency } from '../types/finance';

export function formatCurrency(value: number, showDecimals = true): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(value);
}

export function formatCompactCurrency(value: number): string {
  if (Math.abs(value) >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2).replace('.', ',')} M€`;
  }
  if (Math.abs(value) >= 10_000) {
    return `${(value / 1_000).toFixed(1).replace('.', ',')} k€`;
  }
  return formatCurrency(value, false);
}

export function formatPercent(value: number, showSign = false): string {
  const sign = showSign && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1).replace('.', ',')} %`;
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
  }).format(date);
}

export function formatMonthLabel(yyyyMm: string): string {
  const [y, m] = yyyyMm.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, 1);
  const raw = new Intl.DateTimeFormat('fr-FR', {
    month: 'long',
    year: 'numeric',
  }).format(date);
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function formatShortMonth(yyyyMm: string): string {
  const [y, m] = yyyyMm.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, 1);
  const month = new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(date);
  const shortYear = String(y).slice(-2);
  return `${month.charAt(0).toUpperCase() + month.slice(1)} ${shortYear}`;
}

export function getMonthlyEquivalent(amount: number, frequency: RecurringFrequency): number {
  switch (frequency) {
    case 'Mensuel':
      return amount;
    case 'Trimestriel':
      return amount / 3;
    case 'Annuel':
      return amount / 12;
  }
}

export function getAnnualEquivalent(amount: number, frequency: RecurringFrequency): number {
  switch (frequency) {
    case 'Mensuel':
      return amount * 12;
    case 'Trimestriel':
      return amount * 4;
    case 'Annuel':
      return amount;
  }
}

export function computeWealthBreakdown(accounts: Account[]) {
  let liquidites = 0;
  let epargne = 0;
  let bourse = 0;
  let crypto = 0;
  let autres = 0;

  for (const acc of accounts) {
    switch (acc.type) {
      case 'Compte courant':
        liquidites += acc.balance;
        break;
      case 'Épargne':
        epargne += acc.balance;
        break;
      case 'Bourse / CTO':
      case 'PEA':
        bourse += acc.balance;
        break;
      case 'Crypto':
        crypto += acc.balance;
        break;
      default:
        autres += acc.balance;
        break;
    }
  }

  const total = liquidites + epargne + bourse + crypto + autres;
  return { liquidites, epargne, bourse, crypto, autres, total };
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
