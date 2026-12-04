import { createContext } from 'react';

export type ListFilterDrawerLayout = {
  /** Maximum drawer width in CSS pixels, capped to the viewport. */
  width: number;
  /** Maximum number of equal-width field columns. */
  maxColumns: number;
  /** Preferred minimum field column width in CSS pixels. */
  minColumnWidth: number;
};

export const ListFilterDrawerLayoutContext = createContext<ListFilterDrawerLayout | undefined>(undefined);
