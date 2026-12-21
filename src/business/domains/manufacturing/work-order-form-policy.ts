import type {
  WorkOrderDetailRecord,
  WorkOrderEditableField,
  WorkOrderFormFieldsCapabilities,
} from './work-order-form-types';

const commonFields: readonly WorkOrderEditableField[] = [
  'plannedQty', 'priority', 'planStartTime', 'planEndTime',
  'assigneeId', 'customerId', 'dueDate', 'description',
];
const draftFields: readonly WorkOrderEditableField[] = [
  'routeId', 'receiptWarehouseId', 'drawingUrls',
];

/** One source for edit controls and the update payload's allowed fields. */
export function getWorkOrderEditableFields(
  record: WorkOrderDetailRecord,
  capabilities: WorkOrderFormFieldsCapabilities,
): ReadonlySet<WorkOrderEditableField> {
  const defaults = record.status === 'draft' ? [...commonFields, ...draftFields]
    : record.status === 'released' ? commonFields : [];
  const serverFields = record.editableFields;
  const hostFields = capabilities.resolveEditableFields?.(record);
  const fields = (serverFields ?? defaults).filter(
    (field): field is WorkOrderEditableField =>
      [...commonFields, ...draftFields].some((known) => known === field) &&
      (!hostFields || hostFields.some((allowed) => allowed === field)),
  );
  return new Set(fields);
}
