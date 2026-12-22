'use client';

import React, { createContext, useContext } from 'react';
import type { CatalogProduct } from '@/lib/catalogPersistence';

interface StoreCatalogContextValue {
  products: CatalogProduct[];
  currency: string;
}

const StoreCatalogContext = createContext<StoreCatalogContextValue | null>(null);

export function StoreCatalogProvider({
  products,
  currency,
  children,
}: {
  products: CatalogProduct[];
  currency: string;
  children: React.ReactNode;
}) {
  return (
    <StoreCatalogContext.Provider value={{ products, currency }}>
      {children}
    </StoreCatalogContext.Provider>
  );
}

export function useStoreCatalogContext(): StoreCatalogContextValue | null {
  return useContext(StoreCatalogContext);
}
