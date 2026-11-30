import { ProTableSun } from '../../../components/ProTableSun';
import type { PurchaseReceiptDetailLedgerProps } from './purchase-receipt-detail-ledger-types';
import { usePurchaseReceiptDetailLedgerProTable } from './usePurchaseReceiptDetailLedgerProTable';

/**
 * @sunxu-layer business
 * @sunxu-domain procurement
 * @sunxu-reason Renders the public headless purchase-receipt ledger configuration without duplicating query, view, selection, export, or print behavior.
 * Embedded purchase receipt ledger view.
 */
export function PurchaseReceiptDetailLedger(props: PurchaseReceiptDetailLedgerProps) {
  const ledger = usePurchaseReceiptDetailLedgerProTable(props);
  return (
    <>
      <ProTableSun
        ref={ledger.ref}
        schema={ledger.schema}
        request={ledger.request}
        optionSources={ledger.optionSources}
        renderers={ledger.renderers}
        viewController={ledger.viewController}
        selectionController={ledger.selectionController}
        initialQuery={ledger.initialQuery}
        toolbarLeadingContent={ledger.toolbarLeadingContent}
        actionAvailability={ledger.actionAvailability}
        onQueryChange={ledger.onQueryChange}
        onToolbarAction={ledger.onToolbarAction}
        onRowAction={ledger.onRowAction}
        onBatchAction={ledger.onBatchAction}
        onExport={ledger.onExport}
      />
      {ledger.lifecycleNode}
    </>
  );
}

export { usePurchaseReceiptDetailLedgerProTable } from './usePurchaseReceiptDetailLedgerProTable';
export type { PurchaseReceiptDetailLedgerProTableConfig } from './purchase-receipt-detail-ledger-types';
