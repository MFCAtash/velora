import { useCallback, useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { Link } from '../i18n/LocalizedLink';
import { fetchVehicles, type VehicleCard } from '../api/catalog';
import { api } from '../api/sdk';
import {
  showServerSavedSearchRemovedToast,
  showServerSavedSearchSavedToast
} from '../discovery/discoveryToasts';
import { useI18n } from '../i18n/useI18n';
import { Input } from './ui/Input';
import { Select } from './ui/Select';
import { Textarea } from './ui/Textarea';

export interface GarageVehicle {
  vehicleId: string;
  note: string | null;
  addedAt: string;
  updatedAt: string;
}

export interface GarageCollection {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  vehicles: GarageVehicle[];
}

export interface ServerSavedSearch {
  id: string;
  name: string;
  params: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

const meCollections = '/api/v1/catalog/me/collections';
const meSavedSearches = '/api/v1/catalog/me/saved-searches';

export function GaragePage() {
  const { t } = useI18n();
  const [collections, setCollections] = useState<GarageCollection[]>([]);
  const [savedSearches, setSavedSearches] = useState<ServerSavedSearch[]>([]);
  const [vehicleOptions, setVehicleOptions] = useState<VehicleCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [loginRequired, setLoginRequired] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [savedSearchName, setSavedSearchName] = useState('');
  const [savedSearchQuery, setSavedSearchQuery] = useState('');
  const [savedSearchBrand, setSavedSearchBrand] = useState('');
  const [savedSearchSort, setSavedSearchSort] = useState('relevance');
  const [savedSearchView, setSavedSearchView] = useState('grid');

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      try {
        const [loadedCollections, loadedSearches] = await Promise.all([
          api.get<GarageCollection[]>(meCollections, controller.signal),
          api.get<ServerSavedSearch[]>(meSavedSearches, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setCollections(loadedCollections);
        setSavedSearches(loadedSearches);
        setFailed(false);
        setLoginRequired(false);
      } catch (error) {
        if (controller.signal.aborted) return;
        const status = typeof error === 'object' && error !== null && 'status' in error ? (error as { status: number }).status : 0;
        if (status === 401) setLoginRequired(true);
        else setFailed(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [reloadKey]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchVehicles({ pageSize: 60 }, controller.signal)
      .then((page) => {
        if (!controller.signal.aborted) setVehicleOptions(page.items);
      })
      .catch(() => {
        /* verified options are progressive enhancement */
      });

    return () => controller.abort();
  }, []);

  async function createCollection(event: FormEvent): Promise<void> {
    event.preventDefault();
    const name = newCollectionName.trim();
    if (!name) return;

    try {
      await api.post(meCollections, { name });
      setNewCollectionName('');
      reload();
    } catch {
      setFailed(true);
    }
  }

  async function deleteCollection(collectionId: string): Promise<void> {
    try {
      await api.delete(`${meCollections}/${collectionId}`);
      reload();
    } catch {
      setFailed(true);
    }
  }

  async function createSavedSearch(event: FormEvent): Promise<void> {
    event.preventDefault();
    const name = savedSearchName.trim();
    if (!name) return;

    const params: Record<string, string> = {};
    if (savedSearchQuery.trim()) params.search = savedSearchQuery.trim();
    if (savedSearchBrand.trim()) params.brand = savedSearchBrand.trim();
    if (savedSearchSort !== 'relevance') params.sort = savedSearchSort;
    if (savedSearchView !== 'grid') params.view = savedSearchView;

    try {
      const created = await api.post<ServerSavedSearch>(meSavedSearches, { name, params });
      setSavedSearchName('');
      setSavedSearchQuery('');
      setSavedSearchBrand('');
      setSavedSearchSort('relevance');
      setSavedSearchView('grid');
      reload();
      if (created && typeof created.id === 'string') {
        showServerSavedSearchSavedToast(created.name || name, async () => {
          await api.delete(`${meSavedSearches}/${encodeURIComponent(created.id)}`);
          reload();
        });
      }
    } catch {
      setFailed(true);
    }
  }

  async function removeSavedSearch(savedSearchId: string): Promise<void> {
    const target = savedSearches.find((saved) => saved.id === savedSearchId);
    try {
      await api.delete(`${meSavedSearches}/${savedSearchId}`);
      reload();
      if (target) {
        showServerSavedSearchRemovedToast(target.name, async () => {
          await api.post(meSavedSearches, { name: target.name, params: target.params });
          reload();
        });
      }
    } catch {
      setFailed(true);
    }
  }

  const hasAnything = useMemo(() => collections.length > 0 || savedSearches.length > 0, [collections, savedSearches]);

  if (loginRequired) {
    return (
      <>
        <main id="main-content" tabIndex={-1} className="catalog shell garage-page" aria-labelledby="garage-title">
          <div className="state-box">
            <h2 id="garage-title">{t('garage.title')}</h2>
            <p>{t('garage.loginRequired')}</p>
            <Link className="button button-primary" to="/login?returnTo=%2Fgarage">{t('auth.login.submit')}</Link>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <main id="main-content" tabIndex={-1} className="catalog shell garage-page" aria-labelledby="garage-title">
      <div className="section-heading">
        <div>
          <h2 id="garage-title">{t('garage.title')}</h2>
          <p>{t('garage.subtitle')}</p>
        </div>
      </div>

      {failed ? (
        <div className="state-box" role="alert">
          <p>{t('garage.failed')}</p>
          <button type="button" className="button" onClick={reload}>{t('garage.retry')}</button>
        </div>
      ) : null}

      {loading ? (
        <div className="state-box" role="status">{t('garage.loading')}</div>
      ) : (
        <>
          <form className="save-search-form garage-create" onSubmit={(event) => void createCollection(event)}>
            <Input
              id="garage-collection-name"
              label={t('garage.collectionName')}
              value={newCollectionName}
              placeholder={t('garage.collectionNamePlaceholder')}
              onChange={(event) => setNewCollectionName(event.target.value)}
              maxLength={80}
            />
            <button type="submit" className="button">{t('garage.createCollection')}</button>
          </form>

          {!hasAnything ? <p className="muted-note">{t('garage.empty')}</p> : null}

          <div className="garage-grid">
            {collections.map((collection) => (
              <CollectionCard key={collection.id} collection={collection} vehicleOptions={vehicleOptions} onChanged={reload} onDelete={() => void deleteCollection(collection.id)} />
            ))}
          </div>

          <section className="saved-searches server-saved-searches" aria-label={t('garage.savedSearches')}>
            <h3>{t('garage.savedSearches')}</h3>
            <form className="save-search-form" onSubmit={(event) => void createSavedSearch(event)}>
              <Input
                id="garage-saved-name"
                label={t('filter.saved.name')}
                value={savedSearchName}
                maxLength={80}
                onChange={(event) => setSavedSearchName(event.target.value)}
              />
              <Input
                id="garage-saved-query"
                label={t('filter.search.label')}
                value={savedSearchQuery}
                maxLength={120}
                onChange={(event) => setSavedSearchQuery(event.target.value)}
              />
              <Input
                id="garage-saved-brand"
                label={t('filter.suggestion.brand')}
                value={savedSearchBrand}
                maxLength={120}
                onChange={(event) => setSavedSearchBrand(event.target.value)}
              />
              <Select
                id="garage-saved-sort"
                label={t('filter.sort')}
                value={savedSearchSort}
                onChange={(event) => setSavedSearchSort(event.target.value)}
                options={[
                  { value: 'relevance', label: t('filter.sort.relevance') },
                  { value: 'brand', label: t('filter.sort.brand') },
                  { value: 'model', label: t('filter.sort.model') },
                  { value: 'year', label: t('filter.sort.year') },
                  { value: 'power', label: t('filter.sort.power') }
                ]}
              />
              <Select
                id="garage-saved-view"
                label={t('filter.view')}
                value={savedSearchView}
                onChange={(event) => setSavedSearchView(event.target.value)}
                options={[
                  { value: 'grid', label: t('filter.view.grid') },
                  { value: 'list', label: t('filter.view.list') }
                ]}
              />
              <button type="submit" className="button" disabled={!savedSearchName.trim()}>{t('filter.saved.save')}</button>
            </form>

            {savedSearches.length === 0 ? (
              <p className="muted-note">{t('garage.savedSearchesEmpty')}</p>
            ) : (
              <ul className="saved-list">
                {savedSearches.map((saved) => (
                  <li key={saved.id}>
                    <Link className="link-button saved-restore" to={`/?${new URLSearchParams(saved.params).toString()}`}>{saved.name}</Link>
                    <span className="saved-params">{Object.entries(saved.params).map(([key, value]) => `${key}: ${value}`).join(' · ')}</span>
                    <button type="button" className="link-button danger-link" onClick={() => void removeSavedSearch(saved.id)}>{t('filter.saved.remove')}</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
      </main>
    </>
  );
}

function CollectionCard({
  collection,
  vehicleOptions,
  onChanged,
  onDelete,
}: {
  collection: GarageCollection;
  vehicleOptions: VehicleCard[];
  onChanged: () => void;
  onDelete: () => void;
}) {
  const { t } = useI18n();
  const fieldPrefix = useId();
  const [vehicleId, setVehicleId] = useState('');
  const [note, setNote] = useState('');
  const [editNotes, setEditNotes] = useState<Record<string, string>>({});

  async function addVehicle(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (!vehicleId) return;

    try {
      await api.post(`${meCollections}/${collection.id}/vehicles/${encodeURIComponent(vehicleId)}`, { note: note || null });
      setVehicleId('');
      setNote('');
      onChanged();
    } catch {
      /* validation + auth errors surface in parent reload; don't leak details */
    }
  }

  async function removeVehicle(vehicleIdToRemove: string): Promise<void> {
    try {
      await api.delete(`${meCollections}/${collection.id}/vehicles/${encodeURIComponent(vehicleIdToRemove)}`);
      onChanged();
    } catch {
      /* noop */
    }
  }

  async function saveNote(vehicleIdToSave: string, noteValue: string): Promise<void> {
    try {
      await api.put(`${meCollections}/${collection.id}/vehicles/${encodeURIComponent(vehicleIdToSave)}/note`, { note: noteValue.trim() || null });
      onChanged();
    } catch {
      /* validation shown by server; keep local text */
    }
  }

  const addedIds = new Set(collection.vehicles.map((v) => v.vehicleId));

  return (
    <article className="collection-card">
      <div className="collection-header">
        <h3>{collection.name}</h3>
        <button type="button" className="link-button danger-link" onClick={onDelete}>{t('garage.deleteCollection')}</button>
      </div>

      {collection.vehicles.length === 0 ? <p className="muted-note">{t('garage.collectionEmpty')}</p> : null}

      <ul className="garage-vehicle-list">
        {collection.vehicles.map((vehicle, index) => {
          const key = `${collection.id}:${vehicle.vehicleId}`;
          const draftNote = editNotes[key] ?? vehicle.note ?? '';
          return (
            <li key={vehicle.vehicleId} className="garage-vehicle">
              <Link className="link-button" to={`/vehicles/${encodeURIComponent(vehicle.vehicleId)}`}>{vehicle.vehicleId}</Link>
              <Textarea
                id={`${fieldPrefix}-note-${index}`}
                label={t('garage.note')}
                hideLabel
                value={draftNote}
                placeholder={t('garage.notePlaceholder')}
                maxLength={2000}
                onChange={(event) => setEditNotes((notes) => ({ ...notes, [key]: event.target.value }))}
              />
              <div className="garage-vehicle-actions">
                <button type="button" className="button" onClick={() => void saveNote(vehicle.vehicleId, draftNote)}>{t('garage.saveNote')}</button>
                <button type="button" className="link-button danger-link" onClick={() => void removeVehicle(vehicle.vehicleId)}>{t('compare.remove')}</button>
              </div>
            </li>
          );
        })}
      </ul>

      <form className="garage-add-vehicle" onSubmit={(event) => void addVehicle(event)}>
        <Select
          id={`${fieldPrefix}-add-vehicle`}
          label={t('garage.addVehicle')}
          value={vehicleId}
          onChange={(event) => setVehicleId(event.target.value)}
          options={[
            { value: '', label: t('garage.chooseVehicle') },
            ...vehicleOptions.map((vehicle) => ({
              value: vehicle.id,
              disabled: addedIds.has(vehicle.id),
              label: `${vehicle.brandName} ${vehicle.modelName} ${vehicle.trimName ?? ''} (${vehicle.modelYear})`
            }))
          ]}
        />
        <Input
          id={`${fieldPrefix}-add-note`}
          label={t('garage.note')}
          value={note}
          placeholder={t('garage.notePlaceholder')}
          maxLength={2000}
          onChange={(event) => setNote(event.target.value)}
        />
        <button type="submit" className="button" disabled={!vehicleId}>{t('garage.add')}</button>
      </form>
    </article>
  );
}
