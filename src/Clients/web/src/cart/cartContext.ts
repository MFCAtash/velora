import { createContext } from 'react';
import type { CartLine } from '../api/cart';

export interface CartContextValue {
  items: CartLine[];
  count: number;
  loading: boolean;
  loadError: boolean;
  mutationError: boolean;
  pendingId: string | null;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  refresh: () => void;
  add: (vehicleId: string) => Promise<boolean>;
  remove: (vehicleId: string) => Promise<void>;
  clear: () => Promise<void>;
  has: (vehicleId: string) => boolean;
}

export const CartContext = createContext<CartContextValue | null>(null);