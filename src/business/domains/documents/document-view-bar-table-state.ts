import type { ColumnsState } from '@ant-design/pro-components';
import type { DocumentViewBarController, DocumentViewBarView } from './DocumentViewBar';

type SavedSort = {
  field: string;
  order: 'ascend' | 'descend';
};

type RefCell<T> = { current: T };

export type DocumentViewBarTableState<
  TView extends DocumentViewBarView,
> = DocumentViewBarController<TView> & {
  currentConfig: {
    sort: SavedSort;
    columns: Record<string, ColumnsState>;
  };
  currentSortRef: RefCell<SavedSort>;
  applyingViewRef: RefCell<boolean>;
  params: Record<string, unknown>;
  activeFilterCount: number;
  beforeSearchSubmit: (values: Record<string, unknown>) => Record<string, unknown>;
  resetFilters: () => void;
  changeColumns: (columns: Record<string, ColumnsState>) => void;
  changeSort: (
    field: string | undefined,
    order: 'ascend' | 'descend' | undefined,
  ) => void;
};
