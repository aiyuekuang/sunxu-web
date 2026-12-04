import type {
  FormSchemaForRenderers,
  FormSchemaCustomFieldRenderer,
  ListFieldFilterSchema,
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
  filters: { 'active-choice': ({ value }) => String(value) },
} satisfies ListRendererRegistry<Row, Filters>;

type CheckedList = ListSchemaForRenderers<ListSchema<Row, Filters>, typeof listRenderers>;
type ListField = CheckedList['fields'][number];
type ActiveColumn = { key: 'active'; title: '启用'; dataIndex: 'active' };

type FormValues = { assignee?: string };
declare const formRenderers: {
  'person-picker': FormSchemaCustomFieldRenderer<FormValues>;
};
type FormField = FormSchemaForRenderers<FormValues, typeof formRenderers>['sections'][number]['fields'][number];
type AssigneeField = { name: 'assignee'; label: '负责人'; control: 'custom' };

type NumericPageField = PageFilterField<{ stationId?: number }>;
type StationField = { key: 'stationId'; label: '工位'; control: 'select' };

export type RendererRegistrationContract = [
  Pass<Accepts<ListField, ActiveColumn & { table: { rendererKey: 'active-badge' } }>>,
  Pass<Accepts<ListField, ActiveColumn & { filter: { control: 'custom'; rendererKey: 'active-choice' } }>>,
  Reject<Accepts<ListField, ActiveColumn & { table: { rendererKey: 'active-choice' } }>>,
  Reject<Accepts<ListField, ActiveColumn & { filter: { control: 'custom'; rendererKey: 'missing' } }>>,
  Pass<Accepts<FormField, AssigneeField & { rendererKey: 'person-picker' }>>,
  Reject<Accepts<FormField, AssigneeField & { rendererKey: 'missing' }>>,
  Pass<Accepts<ListFieldFilterSchema<Filters, 'active'>, { control: 'boolean' }>>,
  Pass<Accepts<ListFieldFilterSchema<{ active?: string | boolean }, 'active'>, { control: 'boolean' }>>,
  Reject<Accepts<ListFieldFilterSchema<{ active: string }, 'active'>, { control: 'boolean' }>>,
  Pass<Accepts<NumericPageField, StationField & { options: [{ label: 'A'; value: 1 }] }>>,
  Reject<Accepts<NumericPageField, StationField & { options: [{ label: 'A'; value: '1' }] }>>,
];
