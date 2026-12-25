import type { MessageKey } from '../i18n/messages';
import { showToast } from '../experience/toastStore';
import {
  clearCompare,
  clearFavorites,
  clearSavedSearches,
  getDiscoveryState,
  removeCompare,
  removeFavorite,
  removeSavedSearch,
  restoreCompareAt,
  restoreCompareSnapshot,
  restoreFavoriteAt,
  restoreFavoritesSnapshot,
  restoreSavedSearchAt,
  restoreSavedSearchesSnapshot,
  saveSearch,
  toggleCompare,
  toggleFavorite,
  type SavedSearch
} from './discoveryStore';

interface NamedMessage {
  messageKey: MessageKey;
  variables?: Record<string, string | number>;
}

function namedMessage(
  withName: MessageKey,
  generic: MessageKey,
  name?: string | null
): NamedMessage {
  const clean = name?.trim();
  return clean ? { messageKey: withName, variables: { name: clean } } : { messageKey: generic };
}

function countMessage(
  withCount: MessageKey,
  generic: MessageKey,
  count: number,
  formatNumber: (value: number) => string
): NamedMessage {
  return count > 0
    ? { messageKey: withCount, variables: { count: formatNumber(count) } }
    : { messageKey: generic };
}

// ---------------- compare ----------------

export function toggleCompareWithToast(id: string, name?: string | null): void {
  const before = getDiscoveryState().compareIds;
  const index = before.indexOf(id);
  const result = toggleCompare(id);

  if (result === 'added') {
    showToast({
      ...namedMessage('toast.compare.added', 'toast.compare.addedGeneric', name),
      scope: 'compare',
      undo: () => {
        removeCompare(id);
      }
    });
  } else if (result === 'removed') {
    showToast({
      ...namedMessage('toast.compare.removed', 'toast.compare.removedGeneric', name),
      scope: 'compare',
      undo: () => {
        restoreCompareAt(id, index);
      }
    });
  }
}

export function removeCompareWithToast(id: string, name?: string | null): void {
  const index = getDiscoveryState().compareIds.indexOf(id);
  if (!removeCompare(id)) return;
  showToast({
    ...namedMessage('toast.compare.removed', 'toast.compare.removedGeneric', name),
    scope: 'compare',
    undo: () => {
      restoreCompareAt(id, index);
    }
  });
}

export function clearCompareWithToast(formatNumber: (value: number) => string): void {
  const removed = clearCompare();
  if (removed.length === 0) return;
  showToast({
    ...countMessage('toast.compare.cleared', 'toast.compare.clearedGeneric', removed.length, formatNumber),
    scope: 'compare',
    undo: () => {
      restoreCompareSnapshot(removed);
    }
  });
}

// ---------------- favorites ----------------

export function toggleFavoriteWithToast(id: string, name?: string | null): void {
  const before = getDiscoveryState().favoriteIds;
  const index = before.indexOf(id);
  const result = toggleFavorite(id);

  if (result === 'added') {
    showToast({
      ...namedMessage('toast.favorite.added', 'toast.favorite.addedGeneric', name),
      scope: 'favorites',
      undo: () => {
        removeFavorite(id);
      }
    });
  } else if (result === 'removed') {
    showToast({
      ...namedMessage('toast.favorite.removed', 'toast.favorite.removedGeneric', name),
      scope: 'favorites',
      undo: () => {
        restoreFavoriteAt(id, index);
      }
    });
  }
}

export function clearFavoritesWithToast(formatNumber: (value: number) => string): void {
  const removed = clearFavorites();
  if (removed.length === 0) return;
  showToast({
    ...countMessage('toast.favorite.cleared', 'toast.favorite.clearedGeneric', removed.length, formatNumber),
    scope: 'favorites',
    undo: () => {
      restoreFavoritesSnapshot(removed);
    }
  });
}

// ---------------- saved searches (local cookie store) ----------------

export function saveSearchWithToast(
  name: string,
  params: Record<string, string>
): SavedSearch | null {
  const saved = saveSearch(name, params);
  if (!saved) return null;
  showToast({
    ...namedMessage('toast.savedSearch.saved', 'toast.savedSearch.savedGeneric', saved.name),
    scope: 'savedSearches',
    undo: () => {
      removeSavedSearch(saved.id);
    }
  });
  return saved;
}

export function removeSavedSearchWithToast(id: string): void {
  const before = getDiscoveryState().savedSearches;
  const index = before.findIndex((saved) => saved.id === id);
  const removed = removeSavedSearch(id);
  if (!removed) return;
  showToast({
    ...namedMessage('toast.savedSearch.removed', 'toast.savedSearch.removedGeneric', removed.name),
    scope: 'savedSearches',
    undo: () => {
      restoreSavedSearchAt(removed, index);
    }
  });
}

export function clearSavedSearchesWithToast(formatNumber: (value: number) => string): void {
  const removed = clearSavedSearches();
  if (removed.length === 0) return;
  showToast({
    ...countMessage(
      'toast.savedSearch.cleared',
      'toast.savedSearch.clearedGeneric',
      removed.length,
      formatNumber
    ),
    scope: 'savedSearches',
    undo: () => {
      restoreSavedSearchesSnapshot(removed);
    }
  });
}

// ---------------- saved searches (server Garage) ----------------

export function showServerSavedSearchSavedToast(
  name: string,
  undo: () => void | Promise<void>
): void {
  showToast({
    ...namedMessage('toast.savedSearch.saved', 'toast.savedSearch.savedGeneric', name),
    scope: 'garageSavedSearches',
    undo
  });
}

export function showServerSavedSearchRemovedToast(
  name: string,
  undo: () => void | Promise<void>
): void {
  showToast({
    ...namedMessage('toast.savedSearch.removed', 'toast.savedSearch.removedGeneric', name),
    scope: 'garageSavedSearches',
    undo
  });
}
