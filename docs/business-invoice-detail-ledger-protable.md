# 发票明细台账 ProTableSun API

从 `sunxu-web/business/accounting` 导入 `createBusinessInvoiceDetailLedgerProTable` 和 `createBusinessInvoiceDetailLedgerSavedViewCodec`。配置工厂是发票明细台账唯一的展示逻辑源；宿主继续提供采购/销售模式对应的既有视图资源、controller、权限结果、API、候选项、格式器和发票导航。

消费端直接把工厂结果传给一个 ProTableSun，不经过第二套 Table runtime。保存视图沿用宿主已有的采购/销售 detail-ledger resource；公开 codec 只负责该资源 `{ filters, sort, columns }` payload 与 ProTableSun `SavedViewSnapshot` 的映射，不创建新 resource，也不负责 resource ID 或请求。

```tsx
const serverSortFields = [
  'documentNo', 'invoiceNo', 'invoiceDate', 'quantity',
  'unitPrice', 'amountWithoutTax', 'taxRate', 'taxAmount', 'totalAmount',
];

const savedViewCodec = createBusinessInvoiceDetailLedgerSavedViewCodec({
  mode,
  serverSortFields,
});

// 宿主选择既有 purchase/sales resource；controller 使用 codec 读写其 config。
const viewController = useExistingInvoiceDetailViewController({
  resource: savedViewResourceByMode[mode],
  codec: savedViewCodec,
});

const ledger = createBusinessInvoiceDetailLedgerProTable({
  mode,
  canViewInvoice,
  canViewPrices,
  canExport,
  canCreate,
  statusEnum,
  categoryEnum,
  matchStatusEnum,
  savedViewCodec,
  optionSources: { partner: requestPartnerOptions, material: requestMaterialOptions },
  listApi,
  exportApi,
  downloadExport,
  formatNumber,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatUnit,
  openInvoice,
  onCreate,
  viewController,
});
const { savedViewCodec: _savedViewCodec, ...tableProps } = ledger;
return (
  <ProTableSun
    {...tableProps}
    toolbarLeadingContent={modeSwitch}
  />
);
```

`useExistingInvoiceDetailViewController` 和 `savedViewResourceByMode` 是宿主侧适配点，不属于 Sunxu Web API；资源标识继续取自宿主已有配置。codec 保持采购 `supplierId` / 销售 `customerId`、`startDate` / `endDate`、单选 `status` / 多选 `statuses`，并转换列 `show/order/fixed` 与排序 `{ field, order }`。排序通过宿主提供字段与 accounting 域白名单共同校验，缺省为 `invoiceDate DESC`。codec 的 `schemaVersion` 是 `business-invoice-detail-ledger-v1`。

保存快照不包含资源 ID；宿主仍按模式选 controller 并调用原资源 API。`schema.id` 随模式变化，ProTableSun 负责取消旧请求并重置身份相关的查询、视图、选择和临时列状态。服务端 `priceVisible` 作为 request capability 与宿主价格权限合成，不通过 React 状态重建 schema。

完整可运行目录示例：`examples/catalog/BusinessInvoiceDetailLedgerProTableDemo.tsx`。该示例用单一 ProTableSun 展示台账，并用内存资源适配器实际演示 codec 往返；期初发票 CSV 导入仍由原抽屉承载。
