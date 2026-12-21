import type { DocumentLineColumn } from '../documents/DocumentLineEditableTable';
import {
  createDocumentLineCustomFieldLineColumns,
  getDocumentLineCustomFormDisplayFields,
  getDocumentLineCustomFormFields,
  resolveDocumentLineCustomFieldWidth,
} from '../documents/documentLineCustomFieldColumns';
import type {
  RequisitionFormLineCustomFieldSchema,
  RequisitionOrderItemDraft,
} from './requisition-form-modal-types';

type RequisitionLine = RequisitionOrderItemDraft;
function readObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export function sumRequisitionLineCustomFieldColumnWidths(
  schema: RequisitionFormLineCustomFieldSchema | null | undefined,
): number {
  return getDocumentLineCustomFormDisplayFields(schema).reduce(
    (sum, field) => sum + resolveDocumentLineCustomFieldWidth(field),
    0,
  );
}

export function buildRequisitionLineCustomValuePayload(
  row: RequisitionLine,
  schema: RequisitionFormLineCustomFieldSchema | null | undefined,
) {
  const fields = getDocumentLineCustomFormFields(schema);
  if (!schema || fields.length === 0) return null;
  const inputKeys = new Set(
    (schema.fields ?? [])
      .filter((field) => field.isActive !== false && field.fieldKind === 'input')
      .map((field) => field.fieldKey),
  );
  const currentValues = readObject(row.customValues);
  const preservedValues = Object.fromEntries(
    Object.entries(currentValues).filter(([key]) => inputKeys.has(key)),
  );
  const visibleValues = Object.fromEntries(
    fields.flatMap((field) => {
      if (!Object.hasOwn(currentValues, field.fieldKey) && currentValues[field.fieldKey] == null) return [];
      return [[field.fieldKey, currentValues[field.fieldKey] ?? null]];
    }),
  );
  return {
    customFieldSchemaVersion: schema.schemaVersion,
    customValues: { ...preservedValues, ...visibleValues },
  };
}

export function createRequisitionLineCustomFieldColumns(
  schema: RequisitionFormLineCustomFieldSchema | null | undefined,
): DocumentLineColumn<RequisitionLine>[] {
  return createDocumentLineCustomFieldLineColumns<RequisitionLine>(schema);
}

export function buildRequisitionCustomFieldPreviewItems(
  rows: RequisitionLine[],
  schema: RequisitionFormLineCustomFieldSchema,
): Array<Record<string, unknown>> {
  return rows.map((row) => {
    const item: Record<string, unknown> = {};
    for (const field of schema.systemFields ?? []) {
      if (Object.hasOwn(row, field.key)) item[field.key] = row[field.key];
      else if (field.key === 'quantity' && Object.hasOwn(row, 'qty')) item[field.key] = row.qty;
    }
    item.customValues = readObject(row.customValues);
    return item;
  });
}

export function applyRequisitionCustomFieldPreview(
  rows: RequisitionLine[],
  previews: Array<{
    customComputedValues?: Record<string, unknown>;
    customComputedErrors?: Record<string, unknown>;
  }>,
): RequisitionLine[] {
  return rows.map((row, index) => {
    const preview = previews[index];
    if (!preview) return row;
    return {
      ...row,
      customComputedValues: readObject(preview.customComputedValues),
      customComputedErrors: readObject(preview.customComputedErrors),
    };
  });
}

export function requisitionCustomFieldRuntimeSignature(row: RequisitionLine): string {
  return JSON.stringify({
    customComputedValues: row.customComputedValues ?? {},
    customComputedErrors: row.customComputedErrors ?? {},
  });
}

export function sameRequisitionCustomFieldRuntime(
  left: RequisitionLine[],
  right: RequisitionLine[],
): boolean {
  return left.length === right.length && left.every(
    (row, index) => requisitionCustomFieldRuntimeSignature(row) === requisitionCustomFieldRuntimeSignature(right[index]),
  );
}
