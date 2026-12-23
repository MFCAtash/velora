import { createContext } from 'react';
import type { Language, MessageKey } from './messages';

export type Variables = Record<string, string | number>;

export interface I18nValue {
  language: Language;
  dir: 'rtl' | 'ltr';
  t: (key: MessageKey, variables?: Variables) => string;
  formatNumber: (value: number) => string;
  /** Locale-aware date only (for example an order a follow-up is due). */
  formatDate: (value: string | Date) => string;
  /** Locale-aware date and time (for example a quotation expiry or order event). */
  formatDateTime: (value: string | Date) => string;
  setLanguage: (language: Language) => void;
}

export const I18nContext = createContext<I18nValue | null>(null);
