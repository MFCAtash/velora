import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { addCartItem, clearCart, fetchCart, removeCartItem, type CartLine } from '../api/cart';
import { CartContext, type CartContextValue } from './cartContext';

/**
 * Session cart backed by the API (`/api/v1/commerce/cart`) and an HttpOnly cookie.
 * Nothing is stored in browser storage APIs; state here is only a render cache.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchCart(controller.signal)
      .then((cart) => {
        if (controller.signal.aborted) return;
        setItems(cart.items);
        setError(false);
        setLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError(true);
        setLoading(false);
      });
    return () => controller.abort();
  }, [reloadKey]);

  const refresh = useCallback(() => {
    setLoading(true);
    setError(false);
    setReloadKey((key) => key + 1);
  }, []);

  const add = useCallback(async (vehicleId: string) => {
    setPendingId(vehicleId);
    try {
      const cart = await addCartItem(vehicleId);
      setItems(cart.items);
      setError(false);
      setDrawerOpen(true);
      return true;
    } catch {
      setError(true);
      return false;
    } finally {
      setPendingId(null);
    }
  }, []);

  const remove = useCallback(async (vehicleId: string) => {
    setPendingId(vehicleId);
    try {
      const cart = await removeCartItem(vehicleId);
      setItems(cart.items);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setPendingId(null);
    }
  }, []);

  const clear = useCallback(async () => {
    try {
      const cart = await clearCart();
      setItems(cart.items);
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      count: items.length,
      loading,
      error,
      pendingId,
      drawerOpen,
      openDrawer: () => setDrawerOpen(true),
      closeDrawer: () => setDrawerOpen(false),
      refresh,
      add,
      remove,
      clear,
      has: (vehicleId: string) => items.some((line) => line.vehicleId === vehicleId)
    }),
    [items, loading, error, pendingId, drawerOpen, refresh, add, remove, clear]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}