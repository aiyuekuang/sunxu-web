# 发票明细台账 ProTableSun API

从 `sunxu-web/business/accounting` 导入 `createBusinessInvoiceDetailLedgerProTable`。配置工厂是发票明细台账唯一的展示逻辑源；宿主继续提供采购/销售模式对应的既有视图资源、controller、权限结果、API、候选项、格式器和发票导航。

旧 `BusinessInvoiceDetailLedger` / `DocumentDetailLedgerTable` 发票展示入口已移除；消费端直接把工厂结果传给一个 ProTableSun，不经过旧 Table 配置转译层。新视图使用 ProTableSun 原生 `SavedViewSnapshot`，不读取或迁移旧快照。

```tsx
const serverSortFields = [
  'documentNo', 'invoiceNo', 'invoiceDate', 'quantity',
  'unitPrice', 'amountWithoutTax', 'taxRate', 'taxAmount', 'totalAmount',
];

// 宿主选择既有 purchase/sales resource，controller 直接存取 ProTableSun snapshot。
const viewController = useExistingInvoiceDetailViewController({
  resource: savedViewResourceByMode[mode],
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
  serverSortFields,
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
  onPriceVisibilityChange: setServerPriceVisible,
  viewController,
});

return (
  <ProTableSun
    {...ledger}
    toolbarLeadingContent={modeSwitch}
  />
);
```

`useExistingInvoiceDetailViewController` 和 `savedViewResourceByMode` 是宿主侧适配点，不属于 Sunxu Web API；资源标识继续取自宿主已有配置。控制器直接保存 ProTableSun snapshot；旧快照不做兼容读取或转换。列表 `schema.id` 随采购/销售模式改变，ProTableSun 负责取消旧请求并重置身份相关的查询、视图、选择和临时列状态。

完整可运行目录示例：`examples/catalog/BusinessInvoiceDetailLedgerProTableDemo.tsx`。该示例用一个 ProTableSun 展示台账，并保留期初发票 CSV 导入抽屉；内存 controller 仅演示接缝，产品持久化必须由宿主继续使用原采购/销售资源。
