import {
  Alert,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Radio,
  Row,
  Select,
  Switch,
  theme,
} from 'antd';
import { useEffect, useId } from 'react';
import { QuickDateRangePicker } from '../QuickDateRangePicker';
import type {
  FormSchema,
  FormSchemaCustomField,
  FormSchemaDateField,
  FormSchemaDateRangeField,
  FormSchemaFieldName,
  FormSchemaNumberField,
  FormSchemaOption,
  FormSchemaRadioField,
  FormSchemaSelectField,
  FormSchemaSwitchField,
  FormSchemaTextField,
  FormSchemaTextareaField,
  SchemaFormProps,
} from './types';
import type { FormItemProps } from 'antd';

type FieldPath = readonly (string | number)[];
type ErrorFieldPath = string | number | FieldPath;
type RuntimeFormField<Values extends object> =
  | FormSchemaTextField<Values>
  | FormSchemaTextareaField<Values>
  | FormSchemaNumberField<Values>
  | FormSchemaSelectField<Values>
  | FormSchemaRadioField<Values>
  | FormSchemaSwitchField<Values>
  | FormSchemaDateField<Values>
  | FormSchemaDateRangeField<Values>
  | FormSchemaCustomField<Values>;

type FieldProps<Values extends object> = {
  field: RuntimeFormField<Values>;
  form: SchemaFormProps<Values>['form'];
  renderers: SchemaFormProps<Values>['renderers'];
  formDisabled: boolean;
};

function resolveOptions<Values extends object>(
  options: FormSchemaSelectField<Values>['options'] | FormSchemaRadioField<Values>['options'],
  values: Readonly<Values>,
): FormSchemaOption[] {
  return [...(typeof options === 'function' ? options(values) : options)];
}

function resolveFieldRules<Values extends object>(field: RuntimeFormField<Values>) {
  const rules = field.rules ? [...field.rules] : [];
  if (field.control !== 'number') return rules;

  if (field.min !== undefined) {
    rules.push({
      type: 'number',
      min: field.min,
      message: `${field.label}不能小于 ${field.min}`,
    });
  }
  if (field.max !== undefined) {
    rules.push({
      type: 'number',
      max: field.max,
      message: `${field.label}不能大于 ${field.max}`,
    });
  }
  return rules;
}

function resolveDesktopSpan(columns: 1 | 2 | 3, full: boolean) {
  if (full || columns === 1) return 24;
  return columns === 2 ? 12 : 8;
}

function toFieldPath<Values extends object>(
  name: FormSchemaFieldName<Values>,
): readonly (string | number)[] {
  return typeof name === 'string' ? [name] : name;
}

function getPathValue<Values extends object>(
  values: Values,
  name: FormSchemaFieldName<Values>,
) {
  return toFieldPath(name).reduce<unknown>((current, part) => {
    if (current === null || typeof current !== 'object') return undefined;
    return (current as unknown as Record<string | number, unknown>)[part];
  }, values);
}

function fieldKey<Values extends object>(name: FormSchemaFieldName<Values>) {
  return JSON.stringify(toFieldPath(name));
}

function errorFieldKey(name: ErrorFieldPath) {
  return JSON.stringify(Array.isArray(name) ? name : [name]);
}

function focusMissingRendererDiagnostic(formId: string, nameKey: string) {
  const formElement = document.getElementById(formId);
  const diagnostic = Array.from(
    formElement?.querySelectorAll<HTMLElement>('[data-form-schema-missing-renderer]') ?? [],
  ).find((element) => element.dataset.formSchemaMissingRenderer === nameKey);
  if (!diagnostic) return false;

  diagnostic.scrollIntoView({ block: 'nearest' });
  diagnostic.focus();
  return true;
}

function collectChangedPaths(
  value: unknown,
  path: FieldPath = [],
  paths: FieldPath[] = [],
  ancestors = new Set<object>(),
) {
  if (path.length === 0 && (value === null || typeof value !== 'object')) return paths;
  if (
    value === null ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    value instanceof Date ||
    ('isValid' in value && typeof value.isValid === 'function')
  ) {
    if (path.length > 0) paths.push(path);
    return paths;
  }

  if (ancestors.has(value)) {
    paths.push(path);
    return paths;
  }

  const entries = Object.entries(value);
  if (entries.length === 0) {
    paths.push(path);
    return paths;
  }

  const nextAncestors = new Set(ancestors);
  nextAncestors.add(value);
  entries.forEach(([key, child]) => {
    collectChangedPaths(child, [...path, key], paths, nextAncestors);
  });
  return paths;
}

function pathsOverlap(left: FieldPath, right: FieldPath) {
  const sharedLength = Math.min(left.length, right.length);
  for (let index = 0; index < sharedLength; index += 1) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

function SchemaField<Values extends object>({
  field,
  form,
  renderers,
  formDisabled,
}: FieldProps<Values>) {
  const generatedId = useId();
  const radioLabelId = `sxw-schema-form-label-${generatedId}`;
  const dependencies = field.dependencies ?? [];
  const dependencyValues = Form.useWatch(
    (values: Values) => dependencies.map((name) => getPathValue(values, name)),
    { form, preserve: true },
  );
  void dependencyValues;

  const values = form.getFieldsValue(true) as Readonly<Values>;
  const visible = field.visibleWhen?.(values) ?? true;
  const disabledByCondition = field.disabledWhen?.(values) ?? false;
  const disabled = formDisabled || disabledByCondition;
  const nameKey = fieldKey(field.name);

  useEffect(() => {
    if (!disabledByCondition) return;
    form.setFields([
      {
        name: JSON.parse(nameKey) as FormItemProps['name'],
        errors: [],
      },
    ]);
  }, [disabledByCondition, form, nameKey]);

  if (!visible) return null;

  let control;
  let valuePropName: string | undefined;

  switch (field.control) {
    case 'text':
      control = (
        <Input
          autoComplete={field.autoComplete}
          disabled={disabled}
          maxLength={field.maxLength}
          placeholder={field.placeholder}
        />
      );
      break;
    case 'textarea':
      control = (
        <Input.TextArea
          disabled={disabled}
          maxLength={field.maxLength}
          placeholder={field.placeholder}
          rows={field.rows ?? 3}
        />
      );
      break;
    case 'number': {
      const numberField = field as FormSchemaNumberField<Values>;
      control = (
        <InputNumber
          disabled={disabled}
          max={numberField.max}
          min={numberField.min}
          placeholder={field.placeholder}
          precision={numberField.precision}
          step={numberField.step}
          style={{ width: '100%' }}
        />
      );
      break;
    }
    case 'select':
    case 'multiSelect': {
      const selectField = field as FormSchemaSelectField<Values>;
      const options = resolveOptions(selectField.options, values);
      control = (
        <Select
          allowClear={selectField.allowClear ?? true}
          disabled={disabled}
          mode={field.control === 'multiSelect' ? 'multiple' : undefined}
          options={options}
          optionFilterProp="label"
          placeholder={field.placeholder}
          showSearch={selectField.showSearch ?? options.length >= 6}
        />
      );
      break;
    }
    case 'radio': {
      const radioField = field as FormSchemaRadioField<Values>;
      control = (
        <Radio.Group
          aria-labelledby={radioLabelId}
          disabled={disabled}
          options={resolveOptions(radioField.options, values)}
        />
      );
      break;
    }
    case 'switch':
      control = <Switch disabled={disabled} />;
      valuePropName = 'checked';
      break;
    case 'date':
      control = (
        <DatePicker
          disabled={disabled}
          format={field.format}
          placeholder={field.placeholder}
          style={{ width: '100%' }}
        />
      );
      break;
    case 'dateRange':
      control = (
        <QuickDateRangePicker
          includeDefaultPresets={false}
          disabled={disabled}
          format={field.format}
          placeholder={[
            field.placeholder ?? '开始日期',
            field.placeholder ?? '结束日期',
          ]}
          style={{ width: '100%' }}
        />
      );
      break;
    case 'dateTime':
      control = (
        <DatePicker
          disabled={disabled}
          format={field.format}
          placeholder={field.placeholder}
          showTime
          style={{ width: '100%' }}
        />
      );
      break;
    case 'custom': {
      const customField = field as FormSchemaCustomField<Values>;
      const renderer = renderers?.[customField.rendererKey];
      if (!renderer) {
        const message = `字段“${customField.label}”缺少 renderer 配置`;
        const missingRendererRules = disabledByCondition
          ? []
          : [
              ...(customField.rules ?? []),
              {
                validator: () => Promise.reject(new Error(message)),
              },
            ];
        return (
          <>
            <Form.Item
              dependencies={
                dependencies.length > 0
                  ? (dependencies as unknown as NonNullable<FormItemProps['dependencies']>)
                  : undefined
              }
              hidden
              name={customField.name as FormItemProps['name']}
              preserve={customField.preserve}
              rules={missingRendererRules}
              validateTrigger={customField.validateTrigger}
            >
              <Input type="hidden" />
            </Form.Item>
            <div
              aria-label={message}
              data-form-schema-missing-renderer={fieldKey(customField.name)}
              role="alert"
              tabIndex={-1}
            >
              <Alert showIcon type="error" title={message} />
            </div>
          </>
        );
      }
      control = renderer({ field: customField, form, values, disabled });
      valuePropName = customField.valuePropName ?? 'value';
      break;
    }
    default:
      return null;
  }

  return (
    <Form.Item
      extra={field.extra}
      dependencies={
        dependencies.length > 0
          ? (dependencies as unknown as NonNullable<FormItemProps['dependencies']>)
          : undefined
      }
      label={
        field.control === 'radio' ? (
          <span id={radioLabelId}>{field.label}</span>
        ) : (
          field.label
        )
      }
      name={field.name as FormItemProps['name']}
      preserve={field.preserve}
      rules={disabledByCondition ? [] : resolveFieldRules(field)}
      tooltip={field.tooltip}
      validateTrigger={field.validateTrigger}
      valuePropName={valuePropName}
    >
      {control}
    </Form.Item>
  );
}

function SchemaSection<Values extends object>({
  section,
  columns,
  form,
  renderers,
  disabled,
}: {
  section: FormSchema<Values>['sections'][number];
  columns: 1 | 2 | 3;
  form: SchemaFormProps<Values>['form'];
  renderers: SchemaFormProps<Values>['renderers'];
  disabled: boolean;
}) {
  const { token } = theme.useToken();
  const watchedValues = Form.useWatch(
    (values: Values) => values,
    { form, preserve: true },
  );
  const values = (watchedValues ?? form.getFieldsValue(true)) as Readonly<Values>;
  const titleId = `sxw-schema-form-section-${useId()}`;
  const hasVisibleField = section.fields.some(
    (field) => field.visibleWhen?.(values) ?? true,
  );
  if (!hasVisibleField || (section.visibleWhen && !section.visibleWhen(values))) return null;

  const renderFields = () => (
    <Row gutter={[token.marginLG, 0]}>
      {section.fields.map((field) => {
        const runtimeField = field as unknown as RuntimeFormField<Values>;
        const full = runtimeField.span === 'full' || runtimeField.control === 'textarea';
        const desktopSpan = resolveDesktopSpan(columns, full);
        const tabletSpan = full || columns === 1 ? 24 : 12;

        return (
          <Col key={fieldKey(field.name)} xs={24} sm={24} md={tabletSpan} xl={desktopSpan}>
            <SchemaField<Values>
              field={runtimeField}
              form={form}
              formDisabled={disabled}
              renderers={renderers}
            />
          </Col>
        );
      })}
    </Row>
  );

  if (!section.title) return renderFields();

  return (
    <fieldset
      aria-labelledby={titleId}
      style={{ border: 0, margin: 0, minWidth: 0, padding: 0 }}
    >
      <legend
        id={titleId}
        style={{ marginBottom: token.margin, padding: 0 }}
      >
        <span style={{ fontWeight: token.fontWeightStrong }}>{section.title}</span>
      </legend>
      {renderFields()}
    </fieldset>
  );
}

function collectFields<Values extends object>(schema: FormSchema<Values>) {
  return schema.sections.flatMap((section) =>
    section.fields.map((field) => field as unknown as RuntimeFormField<Values>),
  );
}

export function clearFormSchemaDependentValues<Values extends object>(
  changedValues: Partial<Values>,
  schema: FormSchema<Values>,
  form: SchemaFormProps<Values>['form'],
) {
  if (Object.keys(changedValues).length === 0) return false;

  const fields = collectFields(schema);
  const changedPaths = collectChangedPaths(changedValues);
  const clearedNames = new Set<string>();
  let cleared = false;
  let changed = true;
  while (changed) {
    changed = false;
    fields.forEach((field) => {
      const fieldPath = toFieldPath(field.name);
      const nameKey = fieldKey(field.name);
      const dependencyChanged = field.dependencies?.some((name) => {
        const dependencyPath = toFieldPath(name);
        return changedPaths.some((path) => pathsOverlap(dependencyPath, path));
      });
      const fieldAlreadyChanged = changedPaths.some((path) => pathsOverlap(fieldPath, path));
      if (
        !field.clearOnDependencyChange ||
        !dependencyChanged ||
        fieldAlreadyChanged ||
        clearedNames.has(nameKey)
      ) {
        return;
      }

      form.setFieldValue(
        field.name as Parameters<SchemaFormProps<Values>['form']['setFieldValue']>[0],
        undefined,
      );
      changedPaths.push(fieldPath);
      clearedNames.add(nameKey);
      changed = true;
      cleared = true;
    });
  }
  return cleared;
}

export function SchemaForm<Values extends object>({
  schema,
  form,
  initialValues,
  disabled,
  renderers,
  onFinish,
  onValuesChange,
  onFinishFailed,
  'aria-labelledby': ariaLabelledBy,
}: SchemaFormProps<Values>) {
  const formDomId = `sxw-schema-form-${useId()}`;
  const fields = collectFields(schema);
  const missingRendererNames = new Set(
    fields
      .filter(
        (field) => field.control === 'custom' && !renderers?.[field.rendererKey],
      )
      .map((field) => fieldKey(field.name)),
  );

  const handleValuesChange = (
    changedValues: Partial<Values>,
    allValues: Values,
  ) => {
    const cleared = clearFormSchemaDependentValues(changedValues, schema, form);
    onValuesChange?.(
      changedValues,
      cleared ? (form.getFieldsValue(true) as Values) : allValues,
    );
  };

  const handleFinishFailed: NonNullable<SchemaFormProps<Values>['onFinishFailed']> = (
    errorInfo,
  ) => {
    onFinishFailed?.(errorInfo);
    const firstError = errorInfo.errorFields[0];
    if (!firstError) return;

    const firstErrorKey = errorFieldKey(firstError.name);
    if (missingRendererNames.has(firstErrorKey)) {
      focusMissingRendererDiagnostic(formDomId, firstErrorKey);
      return;
    }

    form.scrollToField(firstError.name, { block: 'nearest', focus: true });
  };

  return (
    <Form<Values>
      aria-labelledby={ariaLabelledBy}
      colon={false}
      disabled={disabled}
      form={form}
      id={formDomId}
      initialValues={initialValues as Values}
      layout="vertical"
      onFinish={onFinish}
      onFinishFailed={handleFinishFailed}
      onValuesChange={handleValuesChange}
      scrollToFirstError={false}
    >
      <SchemaFormFields schema={schema} form={form} disabled={disabled} renderers={renderers} />
    </Form>
  );
}

/** Field layout for an existing Ant Design or ProForm container.
 * Wire clearFormSchemaDependentValues to the owning form's onValuesChange
 * when clearOnDependencyChange is used.
 */
export function SchemaFormFields<Values extends object>({
  schema,
  form,
  disabled,
  renderers,
}: Pick<SchemaFormProps<Values>, 'schema' | 'form' | 'disabled' | 'renderers'>) {
  const { token } = theme.useToken();
  const columns = schema.layout?.columns ?? 2;
  return (
    <>
      {schema.sections.map((section, index) => (
        <div
          key={section.key}
          style={{ marginBottom: index === schema.sections.length - 1 ? 0 : token.marginLG }}
        >
          <SchemaSection
            columns={columns}
            disabled={disabled ?? false}
            form={form}
            renderers={renderers}
            section={section}
          />
        </div>
      ))}
    </>
  );
}
