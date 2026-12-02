import type {
  ListFilterValuePath,
  ListRequest,
  ListRequestParams,
  ListRequestResult,
  ListRendererRegistry,
  ListSchema,
  SavedViewController,
  SelectionController,
} from '../../../components/listSchema.types';

export type DocumentDetailLedgerRequestContext<
  Row,
  FilterValues extends object,
  Summary = unknown,
  Capabilities extends object = object,
> = Parameters<ListRequest<Row, FilterValues, Summary, Capabilities>>[1];

export type DocumentDetailLedgerApiResponse<
  Row,
  Summary = unknown,
  Capabilities extends object = object,
> = Omit<
  ListRequestResult<Row, Summary, Capabilities>,
  'data'
> & {
  list?: readonly Row[];
};

export type DocumentDetailLedgerListAdapterOptions<
  Row,
  FilterValues extends object,
  Summary,
  Query,
  Capabilities extends object = object,
  Response extends DocumentDetailLedgerApiResponse<Row, Summary, Capabilities> =
    DocumentDetailLedgerApiResponse<Row, Summary, Capabilities>,
  Key extends string = Extract<keyof Row | keyof FilterValues, string>,
  ValuePaths extends Partial<Record<Key, ListFilterValuePath>> = {},
> = {
  /** The single field, filter, summary, action, and view schema consumed by ProTableSun. */
  schema: ListSchema<Row, FilterValues, Summary, Key, ValuePaths, Capabilities>;
  /** Maps ProTableSun's full applied query and paging state to the host query contract. */
  buildQuery: (params: ListRequestParams<FilterValues>) => Query;
  /** Receives ProTableSun's AbortSignal unchanged so the host can cancel stale requests. */
  requestList: (
    query: Query,
    context: DocumentDetailLedgerRequestContext<Row, FilterValues, Summary, Capabilities>,
  ) => Promise<Response>;
  /** Optional projection for domain rows such as parent rows expanded into ledger events. */
  mapRows?: (rows: readonly Row[], response: Response) => readonly Row[];
  /** Maps host/domain response fields into the generic capability state committed by the list. */
  mapCapabilities?: (response: Response) => Readonly<Capabilities> | undefined;
  renderers?: ListRendererRegistry<Row, FilterValues, Summary, Key, Capabilities>;
  viewController?: SavedViewController<FilterValues>;
  selectionController?: SelectionController<Row>;
};

export type DocumentDetailLedgerListAdapter<
  Row,
  FilterValues extends object,
  Summary,
  Query,
  Capabilities extends object = object,
  Key extends string = Extract<keyof Row | keyof FilterValues, string>,
  ValuePaths extends Partial<Record<Key, ListFilterValuePath>> = {},
> = {
  schema: ListSchema<Row, FilterValues, Summary, Key, ValuePaths, Capabilities>;
  request: ListRequest<Row, FilterValues, Summary, Capabilities>;
  renderers?: ListRendererRegistry<Row, FilterValues, Summary, Key, Capabilities>;
  viewController?: SavedViewController<FilterValues>;
  selectionController?: SelectionController<Row>;
  /** Builds an unpaginated export query from the same applied query builder as list requests. */
  buildExportQuery: (
    applied: ListRequestParams<FilterValues>['applied'],
  ) => Query;
};

/**
 * @sunxu-layer business
 * @sunxu-domain documents
 * @sunxu-reason Binds document detail-ledger schemas to cancellable host requests and ProTableSun's native view, selection, renderer, and export-query contracts without owning table UI.
 * Headless ProTableSun adapter shared by read-only document detail ledgers.
 */
export function createDocumentDetailLedgerListAdapter<
  Row,
  FilterValues extends object,
  Summary,
  Query,
  Capabilities extends object = object,
  Response extends DocumentDetailLedgerApiResponse<Row, Summary, Capabilities> =
    DocumentDetailLedgerApiResponse<Row, Summary, Capabilities>,
  Key extends string = Extract<keyof Row | keyof FilterValues, string>,
  ValuePaths extends Partial<Record<Key, ListFilterValuePath>> = {},
>({
  schema,
  buildQuery,
  requestList,
  mapRows,
  mapCapabilities,
  renderers,
  viewController,
  selectionController,
}: DocumentDetailLedgerListAdapterOptions<
  Row,
  FilterValues,
  Summary,
  Query,
  Capabilities,
  Response,
  Key,
  ValuePaths
>): DocumentDetailLedgerListAdapter<
  Row,
  FilterValues,
  Summary,
  Query,
  Capabilities,
  Key,
  ValuePaths
> {
  const request: ListRequest<Row, FilterValues, Summary, Capabilities> = async (
    params,
    context,
  ) => {
    const response = await requestList(buildQuery(params), context);
    const list = response.list ?? [];
    return {
      data: mapRows ? mapRows(list, response) : list,
      ...(response.success === undefined ? {} : { success: response.success }),
      ...(response.total === undefined ? {} : { total: response.total }),
      ...(response.nextCursor === undefined ? {} : { nextCursor: response.nextCursor }),
      ...(response.previousCursor === undefined
        ? {}
        : { previousCursor: response.previousCursor }),
      ...(response.emptyKind === undefined ? {} : { emptyKind: response.emptyKind }),
      ...(response.emptyScope === undefined ? {} : { emptyScope: response.emptyScope }),
      ...(response.summary === undefined ? {} : { summary: response.summary }),
      ...(mapCapabilities ? { capabilities: mapCapabilities(response) } : {}),
    };
  };

  return {
    schema,
    request,
    ...(renderers ? { renderers } : {}),
    ...(viewController ? { viewController } : {}),
    ...(selectionController ? { selectionController } : {}),
    buildExportQuery: (applied) =>
      buildQuery({ applied, pagination: { mode: 'none' } }),
  };
}
