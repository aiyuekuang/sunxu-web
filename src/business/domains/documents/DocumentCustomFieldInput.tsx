import {
  ProFormDatePicker,
  ProFormDateTimePicker,
  ProFormDigit,
  ProFormSelect,
  ProFormSwitch,
  ProFormText,
  ProFormTextArea,
} from '@ant-design/pro-components';
import type {
  CustomFieldDefinition,
  CustomFieldFormMode,
  CustomFieldSchema,
} from './custom-field-form-types';

type FieldOption = { label: string; value: string; disabled?: boolean };

function readRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readValidationNumber(
  validationJson: unknown,
  key: string,
): number | undefined {
  const raw = readRecord(validationJson)[key];
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : undefined;
}

function getFieldOptions(field: CustomFieldDefinition): FieldOption[] {
  const rawOptions = readRecord(field.optionsJson).options;
  if (!Array.isArray(rawOptions)) return [];
  return rawOptions
    .map((option) => {
      if (typeof option === 'string') return { label: option, value: option };
      if (!option || typeof option !== 'object') return null;
      const record = option as Record<string, unknown>;
      const value =
        typeof record.value === 'string'
          ? record.value
          : typeof record.key === 'string'
            ? record.key
            : '';
      const label = typeof record.label === 'string' ? record.label : value;
      return value
        ? { label, value, disabled: record.enabled === false }
        : null;
    })
    .filter((option): option is FieldOption => option !== null);
}

export function isDocumentCustomFieldVisible(
  field: CustomFieldDefinition,
  displayKey: 'showInDetail' | 'showInForm',
) {
  return readRecord(field.displayJson)[displayKey] === true;
}

export function getDocumentCustomInputFields(schema: CustomFieldSchema | null) {
  return (schema?.fields ?? []).filter((field) => field.fieldKind === 'input');
}

export function getDocumentCustomFormFields(schema: CustomFieldSchema | null) {
  return getDocumentCustomInputFields(schema).filter((field) =>
    isDocumentCustomFieldVisible(field, 'showInForm'),
  );
}

export function DocumentCustomFieldInput({
  field,
  mode,
}: {
  field: CustomFieldDefinition;
  mode: CustomFieldFormMode;
}) {
  const name = ['customValues', field.fieldKey];
  const required =
    field.requiredPolicy === 'update' ||
    (field.requiredPolicy === 'create' && mode === 'create');
  const rules = required
    ? [{ required: true, message: `请输入${field.label}` }]
    : [];

  if (field.dataType === 'number' || field.dataType === 'decimal') {
    return (
      <ProFormDigit
        name={name}
        label={field.label}
        rules={rules}
        fieldProps={{
          min: readValidationNumber(field.validationJson, 'min'),
          max: readValidationNumber(field.validationJson, 'max'),
        }}
      />
    );
  }
  if (field.dataType === 'boolean') {
    return <ProFormSwitch name={name} label={field.label} />;
  }
  if (field.dataType === 'date') {
    return <ProFormDatePicker name={name} label={field.label} rules={rules} />;
  }
  if (field.dataType === 'datetime') {
    return (
      <ProFormDateTimePicker
        name={name}
        label={field.label}
        rules={rules}
      />
    );
  }
  if (field.dataType === 'select') {
    return (
      <ProFormSelect
        name={name}
        label={field.label}
        options={getFieldOptions(field)}
        rules={rules}
      />
    );
  }
  if (field.dataType === 'multi_select') {
    return (
      <ProFormSelect
        name={name}
        label={field.label}
        mode="multiple"
        options={getFieldOptions(field)}
        rules={rules}
      />
    );
  }
  const maxLength = readValidationNumber(field.validationJson, 'maxLength');
  const textRules =
    maxLength !== undefined
      ? [
          ...rules,
          {
            max: maxLength,
            message: `${field.label}不能超过 ${maxLength} 个字符`,
          },
        ]
      : rules;
  if (
    field.dataType === 'long_text' ||
    field.dataType === 'file' ||
    field.dataType === 'image'
  ) {
    return (
      <ProFormTextArea
        name={name}
        label={field.label}
        rules={textRules}
        fieldProps={{ maxLength }}
      />
    );
  }
  return (
    <ProFormText
      name={name}
      label={field.label}
      rules={textRules}
      fieldProps={{ maxLength }}
    />
  );
}
