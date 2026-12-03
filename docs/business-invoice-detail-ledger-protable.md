# 发票明细台账 ProTableSun API

从 `sunxu-web/business/accounting` 导入 `createBusinessInvoiceDetailLedgerProTable` 和 `createBusinessInvoiceDetailLedgerSavedViewCodec`。配置工厂是发票明细台账唯一的展示逻辑源；宿主继续提供采购/销售模式对应的既有视图资源、controller、权限结果、API、候选项、格式器和发票导航。

消费端直接把工厂结果传给一个 ProTableSun，不经过第二套 Table runtime。保存视图沿用宿主已有的 purchase/sales detail-ledger resource；宿主 controller 与台账工厂持有同一个泛型 codec 实例，Config 满足 native v2 快照契约。默认 codec helper 在原资源上读写 ProTableSun native v2 快照；resource ID 和 API 请求仍归宿主。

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
  sourceModeEnum,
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

useExistingInvoiceDetailViewController 和 savedViewResourceByMode 是宿主侧适配点，不属于 Sunxu Web API；资源标识继续取自宿主已有配置。createBusinessInvoiceDetailLedgerSavedViewCodec({ mode, serverSortFields }) 默认返回 BusinessInvoiceDetailLedgerSavedViewCodec<BusinessInvoiceDetailLedgerSavedViewConfig>。toConfig(snapshot) 写入 { schemaVersion: 'business-invoice-detail-ledger-v2', filters?, sort, columns }：筛选使用采购 supplierId 或销售 customerId、dateRange 和 canonical status；排序使用 fieldKey/sortKey/direction，列使用 fieldKey/visible/order/width/fixed。fromConfig(unknown) 只接受 v2；缺失或不匹配版本返回 { filters: {}, sort: [invoiceDate DESC], columns: [] }，不迁移旧结构。排序由宿主字段和 accounting 域白名单共同校验；列宽限于 48–800 的整数，native 列状态保留 line-custom-* 动态列；写入前由 ProTableSun 按当前 schema 和 capability 投影。需要宿主特定类型时，可将 Config 限定为该 native v2 结构的子类型，host controller 与 factory 继续复用同一个 codec 实例。

保存快照不包含资源 ID；宿主仍按模式选 controller 并调用原资源 API。`schema.id` 随模式变化，ProTableSun 负责取消旧请求并重置身份相关的查询、视图、选择和临时列状态。服务端 `priceVisible` 作为 request capability 与宿主价格权限合成，不通过 React 状态重建 schema。

完整可运行目录示例：`examples/catalog/BusinessInvoiceDetailLedgerProTableDemo.tsx`。该示例用单一 ProTableSun 展示台账，并用内存资源适配器实际演示 codec 往返；期初发票 CSV 导入仍由原抽屉承载。
