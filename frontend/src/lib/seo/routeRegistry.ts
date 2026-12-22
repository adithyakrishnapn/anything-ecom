/**
 * Route Capability Registry for auto-discovery across sitemap.xml, llms.txt, and JSON-LD.
 * Missing commerce routes (products, collections, search) stay disabled until their
 * route files exist, preventing 404 URLs from leaking to search engines.
 * Flipping a flag to true (or adding the route) automatically surfaces all DB records.
 */
export interface StoreRouteCapabilities {
  home: boolean;
  staticPages: boolean;
  blog: boolean;
  products: boolean;
  collections: boolean;
  search: boolean;
}

export const STORE_ROUTE_CAPABILITIES: StoreRouteCapabilities = {
  home: true,
  staticPages: true,
  blog: true,
  products: process.env.NEXT_PUBLIC_ENABLE_PRODUCT_ROUTES === 'true',
  collections: process.env.NEXT_PUBLIC_ENABLE_COLLECTION_ROUTES === 'true',
  search: process.env.NEXT_PUBLIC_ENABLE_SEARCH_ROUTE === 'true',
};
