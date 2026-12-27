import { createContext, useContext } from 'react';
import type { Brand, VehicleCard, VehicleDetail, VehicleFacets, VehicleSeo } from '../api/catalog';
import type {
  ListingDto,
  OfflinePackDto,
  PublicArticleDto,
  PublicArticleSummaryDto,
} from '../api/sdk';
import type { PublicFlagMap } from '../flags/featureFlags';
import type { Language } from '../i18n/messages';
import type { ReferencePriceMap } from '../reference/prices';

/**
 * Data the SSR/SSG step already fetched for the current URL (ADR-003).
 *
 * The same object is serialized into the HTML and read again by the browser entry, so the
 * server markup and the first client render use identical data. Pages fall back to their
 * normal client fetch when a slice is absent (SPA navigation, private routes, API failure).
 */
export interface HomeServerData {
  brands: Brand[];
  vehicles: VehicleCard[];
  totalCount: number;
  totalCapped: boolean;
  facets: VehicleFacets;
}

export interface CatalogServerData {
  brands: Brand[];
  facets: VehicleFacets;
}

export interface VehicleServerData {
  detail: VehicleDetail;
  seo: VehicleSeo;
}

export interface ListingServerData {
  /** Raw Commerce listing DTO; mapped with the same `mapListing` the client fetch uses. */
  dto: ListingDto;
  /** Linked public Catalog vehicle for the spec strip; null when the vehicle is unavailable. */
  vehicle: VehicleDetail | null;
}

export interface ArticlesServerData {
  items: PublicArticleSummaryDto[];
}

export interface ArticleServerData {
  article: PublicArticleDto;
}

export interface OfflinePackServerData {
  pack: OfflinePackDto;
}

export interface ServerData {
  home?: HomeServerData;
  catalog?: CatalogServerData;
  vehicle?: VehicleServerData;
  listing?: ListingServerData;
  articles?: ArticlesServerData;
  article?: ArticleServerData;
  offlinePack?: OfflinePackServerData;
  /**
   * Public feature-flag snapshot fetched at build time. It seeds the client store for the
   * first hydrated render (prerendered header nav and gated content pages), then is
   * revalidated against the live endpoint by `FeatureFlagsBoot`.
   */
  featureFlags?: PublicFlagMap;
  /**
   * Reference-price index fetched at build time from public Commerce listings. When present
   * the app skips its client-side listings request on first load (cards, detail and cart
   * resolve the same reference price from the payload). Absent routes fall back to fetching.
   */
  referencePrices?: ReferencePriceMap;
}

/** Payload injected by `scripts/prerender.mjs` as `window.__VELORA_DATA__`. */
export interface ServerDataPayload {
  initialPath: string;
  language: Language;
  /** Site origin used for the prerendered canonical/JSON-LD; lets client navigation keep it. */
  origin: string;
  data: ServerData;
}

declare global {
  interface Window {
    __VELORA_DATA__?: ServerDataPayload;
  }
}

export const ServerDataContext = createContext<ServerData | null>(null);

export function useServerData(): ServerData | null {
  return useContext(ServerDataContext);
}
