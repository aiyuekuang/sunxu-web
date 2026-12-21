import { createListCustomFilter } from '../../src';
import type {
  FormSchemaForRenderers,
  FormSchemaTypedRenderer,
  ListFieldFilterSchema,
  ListFilterRendererContext,
  ListFilterRendererRegistry,
  ListRendererRegistry,
  ListSchema,
  ListSchemaForRenderers,
  PageFilterField,
} from '../../src';

type Accepts<Contract, Input> = [Input] extends [Contract] ? true : false;
type Pass<T extends true> = T;
type Reject<T extends false> = T;

type Row = { id: string; active: boolean };
type Filters = { active?: boolean };

const listRenderers = {
  cells: { 'active-badge': ({ row }) => String(row.active) },
} satisfies ListRendererRegistry<Row, Filters>;

const activeFilters = {
  'active-choice': ({ value }: ListFilterRendererContext) => String(value),
} satisfies ListFilterRendererRegistry;
const activeFilter = createListCustomFilter(activeFilters, { rendererKey: 'active-choice' });

type CheckedList = ListSchemaForRenderers<ListSchema<Row, Filters>, typeof listRenderers>;
type ListField = CheckedList['fields'][number];
type ActiveColumn = { key: 'active'; title: '启用'; dataIndex: 'active' };

type FormValues = { assignee?: string; quantity?: number; kind?: 'repair' | 'preventive'; nullable?: string | null };
declare const formRenderers: {
  'person-picker': FormSchemaTypedRenderer<FormValues, string>;
  'quantity-picker': FormSchemaTypedRenderer<FormValues, number>;
  'kind-picker': FormSchemaTypedRenderer<FormValues, 'repair' | 'preventive'>;
  'nullable-picker': FormSchemaTypedRenderer<FormValues, string | null>;
};
type FormField = FormSchemaForRenderers<FormValues, typeof formRenderers>['sections'][number]['fields'][number];
type AssigneeField = { name: 'assignee'; label: '负责人'; control: 'custom' };

type NumericPageField = PageFilterField<{ stationId?: number }>;
type StationField = { key: 'stationId'; label: '工位'; control: 'select' };

export type RendererRegistrationContract = [
  Pass<Accepts<ListField, ActiveColumn & { table: { rendererKey: 'active-badge' } }>>,
  Pass<Accepts<ListField, ActiveColumn & { filter: typeof activeFilter }>>,
  Reject<Accepts<ListField, ActiveColumn & { table: { rendererKey: 'active-choice' } }>>,
  Reject<Accepts<ListField, ActiveColumn & { filter: { control: 'custom'; rendererKey: 'missing' } }>>,
  Pass<Accepts<FormField, AssigneeField & { rendererKey: 'person-picker' }>>,
  Reject<Accepts<FormField, AssigneeField & { rendererKey: 'missing' }>>,
  Reject<Accepts<FormField, AssigneeField & { rendererKey: 'quantity-picker' }>>,
  Pass<Accepts<FormField, { name: 'kind'; label: '类型'; control: 'custom'; rendererKey: 'kind-picker' }>>,
  Reject<Accepts<FormField, { name: 'kind'; label: '类型'; control: 'custom'; rendererKey: 'person-picker' }>>,
  Reject<Accepts<FormField, { name: 'assignee'; label: '负责人'; control: 'custom'; rendererKey: 'kind-picker' }>>,
  Reject<Accepts<FormField, { name: 'assignee'; label: '负责人'; control: 'custom'; rendererKey: 'nullable-picker' }>>,
  Pass<Accepts<FormField, { name: 'quantity'; label: '数量'; control: 'custom'; rendererKey: 'quantity-picker' }>>,
  Pass<Accepts<ListFieldFilterSchema<Filters, 'active'>, { control: 'boolean' }>>,
  Pass<Accepts<ListFieldFilterSchema<{ active?: string | boolean }, 'active'>, { control: 'boolean' }>>,
  Reject<Accepts<ListFieldFilterSchema<{ active: string }, 'active'>, { control: 'boolean' }>>,
  Pass<Accepts<NumericPageField, StationField & { options: [{ label: 'A'; value: 1 }] }>>,
  Reject<Accepts<NumericPageField, StationField & { options: [{ label: 'A'; value: '1' }] }>>,
];


const customFilters = {
  'range-picker': ({ id }: ListFilterRendererContext, props: { precision: 'minute' | 'second'; allowClear?: boolean }) =>
    `${id}:${props.precision}`,
  'search-picker': () => null,
  'optional-picker': (_context: ListFilterRendererContext, props: { searchable?: boolean }) =>
    props.searchable ? 'Search' : null,
  'tuple-picker': (_context: ListFilterRendererContext, props: { placeholder: [string, string] }) =>
    props.placeholder.join('–'),
} satisfies ListFilterRendererRegistry;

export function checkFilterConfigCalls() {
  createListCustomFilter(customFilters, {
    rendererKey: 'range-picker',
    rendererProps: { precision: 'second', allowClear: true },
  });
  createListCustomFilter(customFilters, { rendererKey: 'optional-picker' });
  const dateFilter: ListFieldFilterSchema<{ period?: string }, 'period', string | undefined, undefined, 'period'> =
    createListCustomFilter(customFilters, {
      rendererKey: 'tuple-picker',
      rendererProps: { placeholder: ['开始日期', '结束日期'] },
      dependencies: ['period'],
    });
  // @ts-expect-error Both placeholders are required.
  createListCustomFilter(customFilters, { rendererKey: 'tuple-picker', rendererProps: { placeholder: ['开始日期'] } });
  createListCustomFilter(customFilters, { rendererKey: 'search-picker' });
  // @ts-expect-error The registration controls which keys are available here.
  createListCustomFilter(customFilters, { rendererKey: 'missing-picker' });
  // @ts-expect-error Required props must be configured for the selected renderer.
  createListCustomFilter(customFilters, { rendererKey: 'range-picker' });
  // @ts-expect-error Each renderer accepts its own props.
  createListCustomFilter(customFilters, { rendererKey: 'range-picker', rendererProps: { precision: 'day' } });
  // @ts-expect-error Config cannot supply unknown props to the registered renderer.
  createListCustomFilter(customFilters, { rendererKey: 'range-picker', rendererProps: { precision: 'second', clearable: true } });
  // @ts-expect-error A renderer using only context accepts no props.
  createListCustomFilter(customFilters, { rendererKey: 'search-picker', rendererProps: {} });
  const widened: ListFilterRendererRegistry = customFilters;
  // @ts-expect-error A string index signature cannot prove that a renderer is registered.
  createListCustomFilter(widened, { rendererKey: 'search-picker' });
  return dateFilter;
}
