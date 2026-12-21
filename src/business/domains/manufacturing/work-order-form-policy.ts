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
  const fields = capabilities.resolveEditableFields?.(record)
    ?? (record.status === 'draft' ? [...commonFields, ...draftFields] : commonFields);
  return new Set(fields);
}
