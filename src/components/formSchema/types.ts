import type { RegisteredRendererKey } from '../registeredRendererKey';
import type { FormInstance, FormProps, FormRule } from 'antd';
import type { Dayjs } from 'dayjs';
import { createElement, type ComponentType, type ReactElement, type Ref } from 'react';

type FormSchemaNestedFieldRoot<Values extends object> = {
  [Key in Extract<keyof Values, string>]: NonNullable<Values[Key]> extends
    | readonly unknown[]
    | Date
    | RegExp
    | ((...args: never[]) => unknown)
    | { format: (...args: never[]) => string }
    ? never
    : NonNullable<Values[Key]> extends object
      ? Key
      : never;
}[Extract<keyof Values, string>];

type FormSchemaNestedFieldName<Values extends object> = {
  [Parent in FormSchemaNestedFieldRoot<Values>]: readonly [
    Parent,
    Extract<keyof NonNullable<Values[Parent]>, string>,
  ];
}[FormSchemaNestedFieldRoot<Values>];

/** Top-level or one-level object paths; dynamic array-index paths remain domain Form.List work. */
export type FormSchemaFieldName<Values extends object> =
  | Extract<keyof Values, string>
  | FormSchemaNestedFieldName<Values>;

export type FormSchemaOptionValue = string | number;

export type FormSchemaOption<Value extends FormSchemaOptionValue = FormSchemaOptionValue> = {
  label: string;
  value: Value;
  disabled?: boolean;
};

export type FormSchemaOptions<
  Values extends object,
  OptionValue extends FormSchemaOptionValue = FormSchemaOptionValue,
> =
  | readonly FormSchemaOption<OptionValue>[]
  | ((values: Readonly<Values>) => readonly FormSchemaOption<OptionValue>[]);

export type FormSchemaLayout = {
  /** Maximum desktop column count. Narrow screens always use one column. */
  columns?: 1 | 2 | 3;
};

export type FormSchema<Values extends object> = {
  id: string;
  schemaVersion: string | number;
  layout?: FormSchemaLayout;
  sections: readonly FormSchemaSection<Values>[];
};

export type FormSchemaSection<Values extends object> = {
  key: string;
  title?: string;
  /** Hide the complete section when its business values do not apply. */
  visibleWhen?: (values: Readonly<Values>) => boolean;
  fields: readonly FormFieldSchema<Values>[];
};

type FormSchemaFieldValue<
  Values extends object,
  Name extends FormSchemaFieldName<Values>,
> = Name extends keyof Values
  ? Values[Name]
  : Name extends readonly [infer Parent, infer Child]
    ? Parent extends keyof Values
      ? Child extends keyof NonNullable<Values[Parent]>
        ? NonNullable<Values[Parent]>[Child]
        : never
      : never
    : never;

export type DeepPartial<Value> = Value extends
  | string
  | number
  | boolean
  | bigint
  | symbol
  | null
  | undefined
  | Date
  | Dayjs
  | RegExp
  | ((...args: never[]) => unknown)
  ? Value
  : Value extends readonly (infer Item)[]
    ? readonly DeepPartial<Item>[]
    : Value extends object
      ? { [Key in keyof Value]?: DeepPartial<Value[Key]> }
      : Value;

export type FormSchemaFieldBase<
  Values extends object,
  Name extends FormSchemaFieldName<Values> = FormSchemaFieldName<Values>,
> = {
  name: Name;
  label: string;
  /** Use a full row for fields such as long text or a custom composite control. */
  span?: 'full';
  placeholder?: string;
  rules?: readonly FormRule[];
  tooltip?: string;
  /** Decision-critical guidance shown beside the field. */
  extra?: string;
  validateTrigger?: string | string[];
  /** Every value read by a condition or dynamic option callback must be listed. */
  dependencies?: readonly FormSchemaFieldName<Values>[];
  visibleWhen?: (values: Readonly<Values>) => boolean;
  disabledWhen?: (values: Readonly<Values>) => boolean;
  /** Clear this field after a user changes any declared dependency. */
  clearOnDependencyChange?: boolean;
  /** AntD Form.Item value preservation when a conditional field is unmounted. */
  preserve?: boolean;
};

export type FormSchemaTextField<
  Values extends object,
  Name extends FormSchemaFieldName<Values> = FormSchemaFieldName<Values>,
> = FormSchemaFieldBase<Values, Name> & {
  control: 'text';
  maxLength?: number;
  autoComplete?: string;
};

export type FormSchemaTextareaField<
  Values extends object,
  Name extends FormSchemaFieldName<Values> = FormSchemaFieldName<Values>,
> = FormSchemaFieldBase<Values, Name> & {
  control: 'textarea';
  maxLength?: number;
  rows?: number;
};

export type FormSchemaNumberField<
  Values extends object,
  Name extends FormSchemaFieldName<Values> = FormSchemaFieldName<Values>,
> = FormSchemaFieldBase<Values, Name> & {
  control: 'number';
  min?: number;
  max?: number;
  precision?: number;
  step?: number;
};

type FormSchemaSingleOptionValue<Value> = Exclude<Value, null | undefined> extends FormSchemaOptionValue
  ? Exclude<Value, null | undefined>
  : never;
type FormSchemaMultiOptionValue<Value> = Exclude<Value, null | undefined> extends readonly (infer Item)[]
  ? [Item] extends [FormSchemaOptionValue]
    ? Item
    : never
  : never;

export type FormSchemaSingleSelectField<
  Values extends object,
  Name extends FormSchemaFieldName<Values> = FormSchemaFieldName<Values>,
> = FormSchemaFieldBase<Values, Name> & {
  control: 'select';
  options: FormSchemaOptions<
    Values,
    FormSchemaSingleOptionValue<FormSchemaFieldValue<Values, Name>>
  >;
  showSearch?: boolean;
  allowClear?: boolean;
};

export type FormSchemaMultiSelectField<
  Values extends object,
  Name extends FormSchemaFieldName<Values> = FormSchemaFieldName<Values>,
> = FormSchemaFieldBase<Values, Name> & {
  control: 'multiSelect';
  options: FormSchemaOptions<
    Values,
    FormSchemaMultiOptionValue<FormSchemaFieldValue<Values, Name>>
  >;
  showSearch?: boolean;
  allowClear?: boolean;
};

export type FormSchemaSelectField<
  Values extends object,
  Name extends FormSchemaFieldName<Values> = FormSchemaFieldName<Values>,
> = FormSchemaSingleSelectField<Values, Name> | FormSchemaMultiSelectField<Values, Name>;

export type FormSchemaRadioField<
  Values extends object,
  Name extends FormSchemaFieldName<Values> = FormSchemaFieldName<Values>,
> = FormSchemaFieldBase<Values, Name> & {
  control: 'radio';
  options: FormSchemaOptions<
    Values,
    FormSchemaSingleOptionValue<FormSchemaFieldValue<Values, Name>>
  >;
};

export type FormSchemaSwitchField<
  Values extends object,
  Name extends FormSchemaFieldName<Values> = FormSchemaFieldName<Values>,
> = FormSchemaFieldBase<Values, Name> & {
  control: 'switch';
};

export type FormSchemaDateField<
  Values extends object,
  Name extends FormSchemaFieldName<Values> = FormSchemaFieldName<Values>,
> = FormSchemaFieldBase<Values, Name> & {
  control: 'date' | 'dateTime';
  format?: string;
};

export type FormSchemaDateRangeField<
  Values extends object,
  Name extends FormSchemaFieldName<Values> = FormSchemaFieldName<Values>,
> = FormSchemaFieldBase<Values, Name> & {
  control: 'dateRange';
  format?: string;
};

/** A custom renderer must return one control that accepts Form.Item's injected props. */
export type FormSchemaCustomField<
  Values extends object,
  Name extends FormSchemaFieldName<Values> = FormSchemaFieldName<Values>,
> = FormSchemaFieldBase<Values, Name> & {
  control: 'custom';
  rendererKey: string;
  valuePropName?: 'value' | 'checked';
};

/** Props AntD Form.Item injects into a custom field's single control. */
export type FormSchemaCustomControlProps<
  Value = unknown,
  RefTarget = unknown,
  ChangeArgs extends unknown[] = unknown[],
> = {
  value?: Value;
  checked?: boolean;
  onChange?: (...args: ChangeArgs) => void;
  id?: string;
  ref?: Ref<RefTarget>;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean | 'true';
  'aria-required'?: boolean | 'true';
};

type FormSchemaFieldForName<
  Values extends object,
  Name extends FormSchemaFieldName<Values>,
> = FormSchemaFieldValue<Values, Name> extends infer Value
  ? | (Exclude<Value, null | undefined> extends string
        ? FormSchemaTextField<Values, Name>
        : never)
    | (Exclude<Value, null | undefined> extends number
        ? FormSchemaNumberField<Values, Name>
        : never)
    | (Exclude<Value, null | undefined> extends boolean
        ? FormSchemaSwitchField<Values, Name>
        : never)
    | (FormSchemaSingleOptionValue<Value> extends never
        ? never
        : FormSchemaSingleSelectField<Values, Name> | FormSchemaRadioField<Values, Name>)
    | (FormSchemaMultiOptionValue<Value> extends never
        ? never
        : FormSchemaMultiSelectField<Values, Name>)
    | (Exclude<Value, null | undefined> extends Dayjs
        ? FormSchemaDateField<Values, Name>
        : never)
    | (Exclude<Value, null | undefined> extends readonly [Dayjs | null, Dayjs | null]
        ? FormSchemaDateRangeField<Values, Name>
        : never)
    | (Exclude<Value, null | undefined> extends string
        ? FormSchemaTextareaField<Values, Name>
        : never)
    | FormSchemaCustomField<Values, Name>
  : never;

/** Field name, control, and option value types are tied to the form values shape. */
type FormSchemaFieldUnion<
  Values extends object,
  Name extends FormSchemaFieldName<Values>,
> = Name extends FormSchemaFieldName<Values>
  ? FormSchemaFieldForName<Values, Name>
  : never;

export type FormFieldSchema<Values extends object> = FormSchemaFieldUnion<
  Values,
  FormSchemaFieldName<Values>
>;

export type FormSchemaCustomFieldRenderer<Values extends object> = (context: {
  field: FormSchemaCustomField<Values>;
  form: FormInstance<Values>;
  values: Readonly<Values>;
  disabled: boolean;
}) => ReactElement;

declare const formRendererValueType: unique symbol;

/** Associates a custom renderer with the value it accepts in a form field. */
export type FormSchemaTypedRenderer<Values extends object, Value> =
  FormSchemaCustomFieldRenderer<Values> & {
    readonly [formRendererValueType]: (value: Value) => Value;
  };

export function createFormSchemaRenderer<Values extends object, Value, RefTarget = unknown>(
  Control: ComponentType<FormSchemaCustomControlProps<Value, RefTarget, [Value | undefined]> & { disabled: boolean }>,
): FormSchemaTypedRenderer<Values, Value> {
  // Form.Item supplies value, onChange, ref and accessibility props to the control.
  const renderer: FormSchemaCustomFieldRenderer<Values> = ({ disabled }) =>
    createElement(Control, { disabled });
  return renderer as FormSchemaTypedRenderer<Values, Value>;
}

export type FormSchemaRendererRegistry<Values extends object> = Readonly<
  Record<string, FormSchemaCustomFieldRenderer<Values> | undefined>
>;

type CompatibleRendererKeys<
  Values extends object,
  Name extends FormSchemaFieldName<Values>,
  Registry,
> = {
  [Key in RegisteredRendererKey<Registry>]:
    Registry[Key] extends { readonly [formRendererValueType]: (value: infer Value) => unknown }
      ? [Exclude<FormSchemaFieldValue<Values, Name>, undefined>] extends [Exclude<Value, undefined>]
        ? [Exclude<Value, undefined>] extends [Exclude<FormSchemaFieldValue<Values, Name>, undefined>]
          ? Key
          : never
        : never
      : never;
}[RegisteredRendererKey<Registry>];

type RegisterFormField<Values extends object, Field, Registry> =
  Field extends { control: 'custom'; name: infer Name extends FormSchemaFieldName<Values> }
    ? Field & { rendererKey: CompatibleRendererKeys<Values, Name, Registry> }
    : Field;

/** Checks renderer keys and their accepted value types for each custom field. */
export type FormSchemaForRenderers<
  Values extends object,
  Registry extends FormSchemaRendererRegistry<Values>,
> = Omit<FormSchema<Values>, 'sections'> & {
  sections: readonly (Omit<FormSchemaSection<Values>, 'fields'> & {
    fields: readonly RegisterFormField<Values, FormFieldSchema<Values>, Registry>[];
  })[];
};

export type SchemaFormProps<Values extends object> = {
  schema: FormSchema<Values>;
  form: FormInstance<Values>;
  initialValues?: DeepPartial<Values>;
  disabled?: boolean;
  renderers?: FormSchemaRendererRegistry<Values>;
  onFinish: NonNullable<FormProps<Values>['onFinish']>;
  onValuesChange?: FormProps<Values>['onValuesChange'];
  onFinishFailed?: FormProps<Values>['onFinishFailed'];
  'aria-labelledby'?: string;
};
