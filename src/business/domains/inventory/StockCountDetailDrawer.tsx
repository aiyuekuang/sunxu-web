import {
  ModalForm,
  ProFormText,
  ProFormTextArea,
  type ProColumns,
} from '@ant-design/pro-components';
import {
  Alert,
  App,
  Button,
  ConfigProvider,
  Drawer,
  Form,
  Input,
  InputNumber,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DocumentLineBatchSettingsButton,
  type DocumentLineBatchField,
} from '../documents/DocumentLineBatchSettingsButton';
import { DocumentModalForm } from '../documents/DocumentModalForm';
import { ImportFilePanel } from '../documents/ImportFilePanel';
import { ResizableProTable as ProTable } from '../shared/ResizableTable';
import type {
  StockCountDateValue,
  StockCountDetailDrawerProps,
  StockCountDetailLine,
  StockCountDetailModel,
  StockCountLineFormValue,
  StockCountLineInputPayload,
  StockCountSubmitLinePayload,
} from './stock-count-document-components-types';
import {
  changedActual,
  combineActuals,
  countImportJobIds,
  countLineLabel,
  countTemplateScope,
  reconcileActuals,
  useCountRequestKey,
  type ActualConflict,
} from './stock-count-import';
import { StockCountLineFormList } from './StockCountLineFormList';
import { StockCountScopeImport } from './StockCountScopeImport';

interface StockCountLineFormValues {
  lines?: StockCountLineFormValue[];
}

interface StockCountBusinessDateFormValues {
  businessDate: StockCountDateValue;
  reasons?: Record<string, string>;
}

interface StockCountReasonFormValues {
  reason: string;
}

/**
 * @sunxu-layer business
 * @sunxu-domain inventory
 * @sunxu-reason Preserves count status and blind-count display, line editing, actual-count entry, batch updates, and approve/reverse/cancel forms while APIs, permission results, custom fields, date policy, navigation, and messages stay host-owned.
 */
export function StockCountDetailDrawer({
  open,
  loading,
  detail,
  showLocationControl,
  onClose,
  onDetailChange,
  onReloadList,
  onPrint,
  initialAction,
  initialImportFile,
  onRecreate,
  capabilities,
}: StockCountDetailDrawerProps) {
  const { modal, message } = App.useApp();
  const { imports } = capabilities;
  const requestKey = useCountRequestKey(imports, open);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [scopePending, setScopePending] = useState(false);
  const [actualPending, setActualPending] = useState(false);
  const [fileBusy, setFileBusy] = useState(false);
  const fileArea = useRef<HTMLDivElement>(null);
  const [lineForm] = Form.useForm<StockCountLineFormValues>();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [approveOpen, setApproveOpen] = useState(false);
  const [reverseOpen, setReverseOpen] = useState(false);
  const [lineModalOpen, setLineModalOpen] = useState(false);
  const [lineDrafts, setLineDrafts] = useState<StockCountDetailLine[]>([]);
  const [selectedLineIds, setSelectedLineIds] = useState<string[]>([]);
  const [locationFilter, setLocationFilter] = useState<string>();
  const [templatePart, setTemplatePart] = useState(0);
  const [handoff, setHandoff] = useState<{ file: File; key?: string }>();
  const reviewedDraft = useRef<{
    source: StockCountDetailModel;
    lines: StockCountDetailLine[];
  } | null>(null);

  useEffect(() => {
    setLocationFilter(undefined);
    setTemplatePart(0);
  }, [detail?.id, detail?.snapshotVersion, open]);

  useEffect(() => {
    setActualPending(false);
    setSelectedLineIds([]);
    setScopePending(false);
    setFileBusy(false);
    const reviewed = reviewedDraft.current;
    reviewedDraft.current = null;
    setLineDrafts(
      open && reviewed && reviewed.source === detail
        ? reviewed.lines
        : (detail?.lines ?? []).map((line) => ({
            ...line,
            inputActualQty: line.actualQty ?? undefined,
            inputRemarks: line.remarks ?? undefined,
          })),
    );
  }, [detail, open]);

  const availableActions = detail?.availableActions ?? [];
  const canAdjust = capabilities.permissions.canAdjustStock;
  const canEditLines =
    canAdjust && availableActions.includes(capabilities.actionKeys.update);
  const canInputActual =
    canAdjust && availableActions.includes(capabilities.actionKeys.submit);
  const canStart =
    canAdjust && availableActions.includes(capabilities.actionKeys.start);
  const canSave =
    canAdjust &&
    !!capabilities.saveActuals &&
    !!capabilities.actionKeys.saveActual &&
    availableActions.includes(capabilities.actionKeys.saveActual);
  const isPreCount = detail
    ? capabilities.isPreCountStatus(detail.status)
    : false;
  const isCancelled = detail && capabilities.isCancelled?.(detail.status);
  const isBlind = detail?.countMode === capabilities.blindCountModeValue;
  const isBlindPreCount =
    !!isBlind &&
    (isPreCount ||
      !!isCancelled ||
      !!detail?.lines?.some((line) => line.bookQty == null));
  const canShowDifference = !isBlindPreCount && (!isPreCount || canInputActual);
  const dirtyLines = lineDrafts.filter(changedActual);
  const canSelect = canInputActual || (canStart && !!imports);
  const canDownload = !!imports && canSelect;
  const fileKey =
    open && canDownload && detail
      ? `${detail.id}:${detail.snapshotVersion}:${detail.version}`
      : undefined;
  useEffect(() => {
    setHandoff((previous) => {
      if (fileKey && initialImportFile && previous?.file !== initialImportFile)
        return { file: initialImportFile, key: fileKey };
      if (previous?.key && (previous.key !== fileKey || !initialImportFile))
        return { file: previous.file };
      return previous;
    });
  }, [fileKey, initialImportFile]);
  const locationOptions = useMemo(() => {
    if (!showLocationControl || !canDownload) return [];
    const locations = new Map<string, string>();
    for (const line of detail?.lines ?? []) {
      const name =
        line.location?.pathName ||
        line.location?.name ||
        line.storageLocationSnapshot;
      if (line.locationId && name) locations.set(line.locationId, name);
    }
    return [...locations].map(([value, text]) => ({ value, text }));
  }, [showLocationControl, canDownload, detail?.lines]);
  const activeLocation = locationOptions.some(
    ({ value }) => value === locationFilter,
  )
    ? locationFilter
    : undefined;
  const template = useMemo(
    () =>
      countTemplateScope(
        canDownload ? detail?.lines ?? [] : [],
        selectedLineIds,
        activeLocation,
        imports?.templateRowLimit,
        templatePart,
      ),
    [
      canDownload,
      detail?.lines,
      selectedLineIds,
      activeLocation,
      imports?.templateRowLimit,
      templatePart,
    ],
  );
  const pending = actualPending || dirtyLines.length > 0;
  const filledCount = lineDrafts.filter(
    (line) => line.inputActualQty != null,
  ).length;
  const missingReasons =
    isBlind && !isBlindPreCount && detail?.lines
      ? detail.lines.filter(
          (line) =>
            line.varianceQty != null &&
            Number(line.varianceQty) !== 0 &&
            !line.remarks?.trim(),
        )
      : [];
  const lockActions = saving || fileBusy || lineModalOpen;
  const canEditHeaderCustomFields = canEditLines;
  const allActualEntered =
    lineDrafts.length > 0 &&
    lineDrafts.every(
      (line) => !capabilities.isActualQtyBlank(line.inputActualQty),
    );
  const labels = capabilities.labels;

  const lineBatchSettingFields = useMemo<
    DocumentLineBatchField<StockCountDetailLine>[]
  >(
    () => [
      {
        key: 'actualQty',
        label: labels.batchActualQty,
        type: 'number',
        required: true,
        min: capabilities.validation.actualQtyMin,
        precision: capabilities.validation.actualQtyPrecision,
        patch: (inputActualQty) => ({ inputActualQty }),
      },
      {
        key: 'remarks',
        label: labels.batchRemarks,
        type: 'text',
        maxLength: capabilities.validation.remarksBatchMaxLength,
        patch: (inputRemarks) => ({ inputRemarks }),
      },
    ],
    [capabilities.validation, labels.batchActualQty, labels.batchRemarks],
  );

  const patchLine = useCallback(
    (lineId: string, patch: Partial<StockCountDetailLine>) => {
      setLineDrafts((current) =>
        current.map((line) =>
          line.id === lineId
            ? {
                ...line,
                ...('inputActualQty' in patch &&
                patch.inputActualQty !== line.inputActualQty
                  ? { inputRemarks: undefined }
                  : {}),
                ...patch,
              }
            : line,
        ),
      );
    },
    [],
  );

  useEffect(() => {
    const availableIds = new Set(lineDrafts.map((line) => line.id));
    setSelectedLineIds((current) => {
      const next = current.filter((lineId) => availableIds.has(lineId));
      return next.length === current.length ? current : next;
    });
  }, [lineDrafts]);

  const applyLineBatchSettings = useCallback(
    (patches: Array<Partial<StockCountDetailLine>>) => {
      const selectedIds = new Set(selectedLineIds);
      const mergedPatch: Partial<StockCountDetailLine> = {};
      for (const patch of patches) Object.assign(mergedPatch, patch);
      setLineDrafts((current) =>
        current.map((line) =>
          selectedIds.has(line.id)
            ? {
                ...line,
                ...('inputActualQty' in mergedPatch &&
                mergedPatch.inputActualQty !== line.inputActualQty
                  ? { inputRemarks: undefined }
                  : {}),
                ...mergedPatch,
              }
            : line,
        ),
      );
    },
    [selectedLineIds],
  );

  const clearSelectedLines = useCallback(() => {
    setSelectedLineIds([]);
    setTemplatePart(0);
  }, []);

  const runDetailAction = useCallback(
    async (
      action: () => Promise<StockCountDetailModel>,
      successText: string,
      recover?: () => Promise<boolean>,
    ) => {
      if (savingRef.current) return;
      savingRef.current = true;
      setSaving(true);
      try {
        const updatedDetail = await action().catch(async (error: unknown) => {
          if (recover && (await recover())) return undefined;
          throw error;
        });
        if (!updatedDetail) return;
        onDetailChange(updatedDetail);
        onReloadList();
        capabilities.notifySuccess(successText);
      } finally {
        setSaving(false);
        savingRef.current = false;
      }
    },
    [capabilities, onDetailChange, onReloadList],
  );

  function confirmConflicts(conflicts: ActualConflict[], retry = false) {
    return modal.confirm({
      title: retry
        ? `${conflicts.length} 行已更新，保留本次录入？`
        : `覆盖 ${conflicts.length} 行已有录入？`,
      content: (
        <div style={{ maxHeight: '42dvh', overflow: 'auto' }}>
          {retry && (
            <p>最新值 → 本次录入。其他修改会保留，核对后请重新保存。</p>
          )}
          {conflicts.map((item) => (
            <p key={item.id}>
              {item.label}　{item.before} → {item.after}
            </p>
          ))}
        </div>
      ),
      keyboard: !retry,
      okText: retry ? '保留本次录入' : '按文件替换',
      cancelText: retry ? '冲突行用最新值' : '保留原录入',
    });
  }

  async function reviewLatest() {
    if (
      !detail ||
      !canAdjust ||
      !dirtyLines.length ||
      !capabilities.reloadDetail
    )
      return false;
    const latest = await capabilities
      .reloadDetail(detail.id)
      .catch(() => undefined);
    if (
      !latest ||
      !latest.availableActions?.includes(capabilities.actionKeys.submit)
    )
      return false;
    const review = reconcileActuals(
      detail,
      latest,
      dirtyLines,
      capabilities.getOwnerPresentation,
    );
    if (!review) return false;
    const { next, conflicts } = review;
    if (conflicts.length && !(await confirmConflicts(conflicts, true))) {
      const keepRemote = new Set(conflicts.map(({ id }) => id));
      next.forEach((line, index) => {
        if (keepRemote.has(line.id)) {
          next[index] = {
            ...line,
            importJobId: undefined,
            inputActualQty: line.actualQty ?? undefined,
            inputRemarks: line.remarks ?? undefined,
          };
        }
      });
    }
    reviewedDraft.current = { source: latest, lines: next };
    onDetailChange(latest);
    onReloadList();
    message.info(
      next.some(changedActual)
        ? '已保留未保存的修改，请核对后重新保存'
        : '已同步最新实盘数',
    );
    return true;
  }

  async function handleActual(action: 'start' | 'save' | 'submit') {
    if (!detail || actualPending || lockActions) return;
    if (action === 'submit' && !allActualEntered) {
      capabilities.notifyWarning(labels.missingActualQty);
      return;
    }
    const changes = imports ? dirtyLines : action === 'start' ? [] : lineDrafts;
    if (changes.some((line) => line.inputActualQty == null)) {
      capabilities.notifyWarning('请补齐修改行的实盘数量。盘为零时请填 0');
      return;
    }
    const lines: StockCountSubmitLinePayload[] = changes.map((line) => ({
      ...capabilities.buildSubmitLinePayload(
        line,
        capabilities.lineCustomFieldSchema,
      ),
      version: line.version,
    }));
    const ctx = {
      snapshotVersion: detail.snapshotVersion,
      importJobIds: countImportJobIds(changes),
      clientRequestId: requestKey([
        action,
        detail.id,
        detail.version,
        lines,
        countImportJobIds(changes),
      ]),
    };
    if (action === 'start')
      await runDetailAction(
        () =>
          capabilities.startStockCount(
            detail.id,
            lines.length ? lines : undefined,
            ctx,
          ),
        lines.length ? '已开始盘点并暂存实盘数量' : labels.started,
        reviewLatest,
      );
    if (action === 'save' && capabilities.saveActuals) {
      const save = capabilities.saveActuals;
      await runDetailAction(
        () => save(detail.id, lines, ctx),
        '实盘数量已暂存',
        reviewLatest,
      );
    }
    if (action === 'submit')
      await runDetailAction(
        () => capabilities.submitStockCount(detail.id, lines, ctx),
        labels.submitted,
        reviewLatest,
      );
  }

  const handleApproveFinish = useCallback(
    async (values: StockCountBusinessDateFormValues) => {
      if (!detail) return false;
      await runDetailAction(
        () =>
          capabilities.approveStockCount(
            detail.id,
            capabilities.normalizeBusinessDate(values.businessDate),
            missingReasons.length
              ? missingReasons.map((line) => ({
                  id: line.id,
                  remarks: values.reasons?.[line.id]?.trim() ?? '',
                }))
              : undefined,
          ),
        labels.approved,
      );
      setApproveOpen(false);
      return true;
    },
    [capabilities, detail, labels.approved, runDetailAction, missingReasons],
  );

  const handleLineModalFinish = useCallback(
    async (values: StockCountLineFormValues) => {
      if (!detail) return false;
      if (scopePending) return false;
      const source: StockCountLineFormValue[] =
        lineForm.getFieldValue('lines') ?? values.lines ?? [];
      const lines: StockCountLineInputPayload[] = source.map((line) =>
        capabilities.buildLineInputPayload(
          line,
          capabilities.lineCustomFieldSchema,
        ),
      );
      if (lines.length === 0) {
        capabilities.notifyWarning(labels.minimumLineMessage);
        return false;
      }
      const count =
        detail.lines?.filter((line) => line.actualQty != null).length ?? 0;
      const original = capabilities
        .toLineInputValues(detail, capabilities.lineCustomFieldSchema)
        .map((line) =>
          capabilities.buildLineInputPayload(
            line,
            capabilities.lineCustomFieldSchema,
          ),
        );
      const unchanged = JSON.stringify(original) === JSON.stringify(lines);
      if (count > 0 || unchanged) {
        const proceed = await modal.confirm({
          title: unchanged ? '按原范围重新获取快照？' : '确认调整盘点范围？',
          content: unchanged
            ? `将清除 ${count} 行实盘数量，之前下载的盘点表失效，请重新盘点。`
            : '未变更行保留实盘数量，变更行需要重新盘点。库存已变动时，请按原范围重新获取快照后复盘。',
          okText: unchanged ? '重新获取快照' : '确认调整',
          cancelText: '取消',
        });
        if (!proceed) return false;
      }
      const importJobIds = countImportJobIds(source);
      await runDetailAction(
        () =>
          capabilities.updateStockCountLines(detail.id, lines, {
            version: detail.version,
            confirmReset: count > 0,
            refreshSnapshot: unchanged || undefined,
            importJobIds,
            clientRequestId: requestKey([
              'update',
              detail.id,
              detail.version,
              lines,
              unchanged,
              importJobIds,
            ]),
          }),
        labels.linesUpdated,
      );
      return true;
    },
    [
      capabilities,
      detail,
      labels,
      runDetailAction,
      lineForm,
      modal,
      requestKey,
      scopePending,
    ],
  );

  const handleReverseFinish = useCallback(
    async (
      values: StockCountReasonFormValues & StockCountBusinessDateFormValues,
    ) => {
      if (!detail) return false;
      const reason = values.reason.trim();
      if (!reason) {
        capabilities.notifyWarning(labels.reverseReasonWarning);
        return false;
      }
      await runDetailAction(
        () =>
          capabilities.reverseStockCount(
            detail.id,
            capabilities.normalizeBusinessDate(values.businessDate),
            reason,
          ),
        labels.reversed,
      );
      return true;
    },
    [capabilities, detail, labels, runDetailAction],
  );

  const handleCancelFinish = useCallback(
    async (values: StockCountReasonFormValues) => {
      if (!detail) return false;
      const reason = values.reason.trim();
      if (!reason) {
        capabilities.notifyWarning(labels.cancelReasonWarning);
        return false;
      }
      await runDetailAction(
        () => capabilities.cancelStockCount(detail.id, reason),
        labels.cancelled,
      );
      return true;
    },
    [capabilities, detail, labels, runDetailAction],
  );

  const maintain = useCallback(() => {
    if (!detail || !canEditLines) return;
    lineForm.resetFields();
    lineForm.setFieldValue(
      'lines',
      capabilities.toLineInputValues(
        detail,
        capabilities.lineCustomFieldSchema,
      ),
    );
    setLineModalOpen(true);
  }, [lineForm, detail, capabilities, canEditLines]);

  const opened = useRef(false);
  useEffect(() => {
    if (!open) {
      opened.current = false;
      return;
    }
    if (opened.current || !detail) return;
    opened.current = true;
    if (initialAction === 'maintain-lines') maintain();
    if (
      initialAction === 'approve' &&
      canAdjust &&
      availableActions.includes(capabilities.actionKeys.approve)
    )
      setApproveOpen(true);
    if (
      initialAction === 'cancel' &&
      canAdjust &&
      availableActions.includes(capabilities.actionKeys.cancel)
    )
      setCancelOpen(true);
    if (
      initialAction === 'reverse' &&
      capabilities.permissions.canReverseStock &&
      availableActions.includes(capabilities.actionKeys.reverse)
    )
      setReverseOpen(true);
  }, [
    open,
    detail,
    initialAction,
    canAdjust,
    availableActions,
    capabilities,
    maintain,
  ]);

  const lineColumns = useMemo<ProColumns<StockCountDetailLine>[]>(
    () => [
      {
        title: labels.materialName,
        dataIndex: ['material', 'name'],
        width: 180,
        ellipsis: true,
        render: (_, record) => (
          <Space wrap>
            {record.material?.name || record.materialId}
            {changedActual(record) && <Tag color="processing">未保存</Tag>}
          </Space>
        ),
      },
      {
        title: labels.materialCode,
        dataIndex: ['material', 'code'],
        width: 150,
        render: (_, record) => record.material?.code || '-',
      },
      {
        title: '规格',
        dataIndex: ['material', 'spec'],
        width: 120,
        ellipsis: true,
      },
      {
        title: '单位',
        dataIndex: ['material', 'unit'],
        width: 74,
        render: (_, line) =>
          capabilities.formatUnit?.(line.material?.unit) ||
          line.material?.unit ||
          '—',
      },
      {
        title: labels.actualQty,
        dataIndex: 'actualQty',
        width: 150,
        render: (_, record) =>
          canInputActual ? (
            <InputNumber
              aria-label={`${
                record.material?.name ?? record.materialId
              }实盘数量`}
              min={capabilities.validation.actualQtyMin}
              precision={capabilities.validation.actualQtyPrecision}
              value={record.inputActualQty}
              style={{ width: 128 }}
              onChange={(value) =>
                patchLine(record.id, { inputActualQty: value })
              }
            />
          ) : record.inputActualQty == null ? (
            '未盘'
          ) : (
            capabilities.formatQuantity(record.inputActualQty)
          ),
      },
      {
        title: labels.bookQty,
        dataIndex: 'bookQty',
        width: 100,
        align: 'right',
        hideInTable: isBlindPreCount,
        render: (_, record) => capabilities.formatQuantity(record.bookQty),
      },
      {
        title: labels.differenceQty,
        dataIndex: 'varianceQty',
        width: 100,
        align: 'right',
        hideInTable: !canShowDifference,
        render: (_, record) => {
          const variance =
            record.inputActualQty !== undefined &&
            record.inputActualQty !== null
              ? Number(record.inputActualQty) - Number(record.bookQty ?? 0)
              : record.varianceQty;
          if (variance == null) return null;
          return (
            <Typography.Text type={capabilities.getVarianceTextType(variance)}>
              {capabilities.formatQuantity(variance)}
            </Typography.Text>
          );
        },
      },
      {
        title: labels.stockOwner,
        dataIndex: 'ownerType',
        width: 120,
        render: (_, record) => {
          const owner = capabilities.getOwnerPresentation(record.ownerType);
          return (
            <Tag color={owner.color}>
              {[owner.label, record.ownerCode].filter(Boolean).join(' ')}
            </Tag>
          );
        },
      },
      {
        title: labels.locationColumn,
        key: 'location',
        dataIndex: ['location', 'pathName'],
        filters: locationOptions.length > 1 ? locationOptions : undefined,
        filterSearch: true,
        filterMultiple: false,
        filteredValue: activeLocation ? [activeLocation] : null,
        onFilter: (value, line) => line.locationId === value,
        width: 160,
        ellipsis: true,
        hideInTable: !showLocationControl,
        render: (_, record) =>
          record.location?.pathName ||
          record.location?.name ||
          record.storageLocationSnapshot ||
          '-',
      },
      {
        title: labels.batchNo,
        dataIndex: 'batchNo',
        width: 130,
        render: (_, record) => record.batchNo || '-',
      },
      {
        title: labels.remarks,
        dataIndex: 'remarks',
        width: 180,
        render: (_, record) =>
          canInputActual ? (
            <Input
              value={record.inputRemarks ?? ''}
              aria-label={`${
                record.material?.name ?? record.materialId
              }差异原因`}
              maxLength={capabilities.validation.remarksBatchMaxLength}
              placeholder={labels.differenceReason}
              onChange={(event) =>
                patchLine(record.id, { inputRemarks: event.target.value })
              }
            />
          ) : (
            record.inputRemarks || '-'
          ),
      },
      {
        title: labels.reservedQty,
        dataIndex: 'reservedQty',
        width: 90,
        align: 'right',
        hideInTable: isBlindPreCount,
        render: (_, record) => capabilities.formatQuantity(record.reservedQty),
      },
      {
        title: labels.frozenQty,
        dataIndex: 'frozenQty',
        width: 90,
        align: 'right',
        hideInTable: isBlindPreCount,
        render: (_, record) => capabilities.formatQuantity(record.frozenQty),
      },
      ...capabilities.renderLineCustomFieldColumns(
        capabilities.lineCustomFieldSchema,
      ),
      {
        title: labels.postingTransaction,
        dataIndex: 'adjustTransactionId',
        width: 150,
        render: (_, record) =>
          record.adjustTransaction?.transactionNo ||
          record.adjustTransactionId ||
          '-',
      },
    ],
    [
      canInputActual,
      canShowDifference,
      capabilities,
      isBlindPreCount,
      activeLocation,
      locationOptions,
      labels,
      patchLine,
      showLocationControl,
    ],
  );

  const statusPresentation = detail
    ? capabilities.getStatusPresentation(detail.status)
    : undefined;
  const canPrint =
    capabilities.permissions.canPrintJob &&
    capabilities.permissions.canViewStockList;
  const hasAction = (action: string) => availableActions.includes(action);

  return (
    <>
      <Drawer
        title={detail ? labels.countTitle(detail.countNo) : labels.emptyTitle}
        open={open}
        size="86vw"
        onClose={async () => {
          if (lockActions) return;
          if (
            pending &&
            !(await modal.confirm({
              title: '放弃未保存的实盘录入？',
              okText: '放弃',
              cancelText: '继续录入',
            }))
          )
            return;
          onClose();
        }}
        afterOpenChange={(shown) => {
          if (shown && initialAction === 'import-actual')
            fileArea.current?.focus();
        }}
        destroyOnHidden
      >
        {detail ? (
          <Space orientation="vertical" size={16} style={{ width: '100%' }}>
            <Space wrap>
              {statusPresentation ? (
                <Tag color={statusPresentation.color}>
                  {statusPresentation.label}
                </Tag>
              ) : null}
              <span>
                {labels.warehouse}：
                {detail.warehouse?.name ?? detail.warehouseId}
              </span>
              {showLocationControl ? (
                <span>
                  {labels.location}：
                  {detail.location?.pathName ||
                    detail.location?.name ||
                    detail.storageLocationSnapshot ||
                    labels.warehouseLevel}
                </span>
              ) : null}
              <span>
                {labels.countDate}：
                {capabilities.formatDateTime(detail.countDate)}
              </span>
              <span>
                {labels.countMode}：
                {capabilities.getCountModeLabel(detail.countMode)}
              </span>
            </Space>

            {open && imports && canDownload && (
              <div ref={fileArea} tabIndex={-1}>
                {template.index != null && (
                  <Select
                    aria-label="下载盘点表分包"
                    disabled={lockActions}
                    style={{ width: 'min(320px,100%)', marginBottom: 8 }}
                    value={template.index}
                    options={template.options}
                    onChange={setTemplatePart}
                  />
                )}
                <ImportFilePanel
                  key={fileKey}
                  initialFile={
                    handoff && handoff.key === fileKey
                      ? handoff.file
                      : undefined
                  }
                  targetType={imports.actualTarget}
                  mode="fill"
                  fileLabel={
                    template.index == null
                      ? detail.countNo
                      : `${detail.countNo}_第${template.index + 1}包`
                  }
                  templateLabel="下载盘点表"
                  uploadLabel="导入实盘数"
                  context={{
                    warehouseId: detail.warehouseId,
                    orderId: detail.id,
                    snapshotVersion: detail.snapshotVersion,
                    blind: isBlind,
                  }}
                  scopeIds={template.scopeIds}
                  disabled={saving}
                  onBusy={setFileBusy}
                  onPending={setActualPending}
                  onApplyRows={async ({ jobId, rows }) => {
                    const { next, conflicts } = combineActuals(
                      lineDrafts,
                      rows.map(imports.toLine),
                      jobId,
                      capabilities.getOwnerPresentation,
                    );
                    if (
                      conflicts.length &&
                      !(await confirmConflicts(conflicts))
                    )
                      return false;
                    const changes = next.filter(
                      (line, index) => line !== lineDrafts[index],
                    ).length;
                    setLineDrafts(next);
                    message.info(
                      changes
                        ? `已带入 ${changes} 行，尚未保存`
                        : '与已有录入一致',
                    );
                    return true;
                  }}
                />
              </div>
            )}

            <Space wrap>
              {canPrint ? (
                <Button onClick={() => onPrint(detail.id)}>
                  {capabilities.getPrintActionLabel(detail.status)}
                </Button>
              ) : null}
              {hasAction(capabilities.actionKeys.start) &&
              capabilities.permissions.canAdjustStock ? (
                <Button
                  type={dirtyLines.length ? 'primary' : 'default'}
                  disabled={lockActions || actualPending}
                  loading={saving}
                  onClick={() => handleActual('start')}
                >
                  {dirtyLines.length ? '开始盘点并暂存' : labels.startCount}
                </Button>
              ) : null}
              {isPreCount && (
                <span role="status">
                  已填 {filledCount} / {lineDrafts.length} 行
                </span>
              )}
              {canSave && (
                <Button
                  disabled={lockActions || actualPending || !dirtyLines.length}
                  loading={saving}
                  onClick={() => handleActual('save')}
                >
                  暂存{dirtyLines.length ? ` ${dirtyLines.length} 行` : ''}
                </Button>
              )}
              {hasAction(capabilities.actionKeys.submit) &&
              capabilities.permissions.canAdjustStock ? (
                <Button
                  type="primary"
                  disabled={!allActualEntered || lockActions || actualPending}
                  loading={saving}
                  onClick={() => handleActual('submit')}
                >
                  {labels.submitCount}
                </Button>
              ) : null}
              {canEditLines && capabilities.permissions.canAdjustStock ? (
                <Button disabled={pending || lockActions} onClick={maintain}>
                  {labels.maintainLines}
                </Button>
              ) : null}
              {isCancelled && canAdjust && onRecreate && (
                <Button onClick={() => onRecreate(detail)}>按原范围新增</Button>
              )}
              {hasAction(capabilities.actionKeys.approve) &&
              capabilities.permissions.canAdjustStock ? (
                <Button type="primary" onClick={() => setApproveOpen(true)}>
                  {labels.approveAndPost}
                </Button>
              ) : null}
              {hasAction(capabilities.actionKeys.reverse) &&
              capabilities.permissions.canReverseStock ? (
                <Button danger onClick={() => setReverseOpen(true)}>
                  {labels.reverseCount}
                </Button>
              ) : null}
              {hasAction(capabilities.actionKeys.cancel) &&
              capabilities.permissions.canAdjustStock ? (
                <Button
                  danger
                  disabled={lockActions || pending}
                  onClick={() => setCancelOpen(true)}
                >
                  {labels.cancelCount}
                </Button>
              ) : null}
            </Space>

            {capabilities.renderHeaderCustomFields(
              detail,
              capabilities.permissions.canAdjustStock &&
                canEditHeaderCustomFields,
            )}

            <div
              role="region"
              aria-label={labels.lineTable}
              aria-busy={loading}
            >
              <ConfigProvider componentDisabled={lockActions}>
                <ProTable<StockCountDetailLine>
                  rowKey="id"
                  search={false}
                  loading={loading}
                  dataSource={lineDrafts}
                  columns={lineColumns}
                  onChange={(_, filters, _sorter, extra) => {
                    if (extra.action !== 'filter') return;
                    const next = filters.location?.[0];
                    setLocationFilter(
                      typeof next === 'string' ? next : undefined,
                    );
                    clearSelectedLines();
                  }}
                  rowSelection={
                    canSelect
                      ? {
                          selectedRowKeys: selectedLineIds,
                          onChange: (keys) => {
                            setTemplatePart(0);
                            setSelectedLineIds(keys.map(String));
                          },
                        }
                      : undefined
                  }
                  tableAlertOptionRender={
                    canSelect
                      ? ({ onCleanSelected }) => (
                          <Space>
                            {canInputActual && (
                              <DocumentLineBatchSettingsButton<StockCountDetailLine>
                                selectedCount={selectedLineIds.length}
                                fields={lineBatchSettingFields}
                                onApply={applyLineBatchSettings}
                              />
                            )}
                            <Button
                              type="link"
                              onClick={() => {
                                onCleanSelected();
                                clearSelectedLines();
                              }}
                            >
                              {labels.clearSelection}
                            </Button>
                          </Space>
                        )
                      : undefined
                  }
                  pagination={{
                    pageSize: 50,
                    hideOnSinglePage: true,
                    showSizeChanger: false,
                  }}
                  scroll={{ x: 'max-content', y: 'calc(100dvh - 360px)' }}
                  options={false}
                />
              </ConfigProvider>
            </div>
          </Space>
        ) : null}
      </Drawer>

      <DocumentModalForm<StockCountLineFormValues>
        key={detail?.id ?? 'stock-count-lines'}
        title={labels.lineUpdateTitle}
        width={900}
        open={lineModalOpen}
        form={lineForm}
        modalProps={{ destroyOnHidden: true }}
        initialValues={{
          lines: detail
            ? capabilities.toLineInputValues(
                detail,
                capabilities.lineCustomFieldSchema,
              )
            : [],
        }}
        onOpenChange={(nextOpen) => {
          setLineModalOpen(nextOpen);
          if (!nextOpen) {
            lineForm.resetFields();
            setScopePending(false);
          }
        }}
        submitter={{ submitButtonProps: { disabled: scopePending } }}
        onFinish={handleLineModalFinish}
      >
        <Alert
          showIcon
          type="warning"
          style={{ marginBottom: 16 }}
          message={labels.lineUpdateWarning}
        />
        <StockCountLineFormList
          form={lineForm}
          importArea={
            imports &&
            detail &&
            lineModalOpen && (
              <StockCountScopeImport
                key={`${detail.id}:${detail.snapshotVersion}`}
                form={lineForm}
                imports={imports}
                warehouseId={detail.warehouseId}
                locationId={detail.locationId ?? undefined}
                countMode={detail.countMode}
                orderId={detail.id}
                snapshotVersion={detail.snapshotVersion}
                onPending={setScopePending}
              />
            )
          }
          warehouseId={detail?.warehouseId}
          showLocationControl={showLocationControl}
          lineCustomFieldSchema={capabilities.lineCustomFieldSchema}
          titlePrefix={labels.maintainLines}
          minLineCount={capabilities.validation.minimumLineCount}
          capabilities={capabilities.lineFormCapabilities}
        />
      </DocumentModalForm>

      <ModalForm<StockCountBusinessDateFormValues>
        key={`approve-${detail?.id ?? 'empty'}`}
        title={labels.approveTitle}
        open={approveOpen}
        modalProps={{ destroyOnHidden: true }}
        onOpenChange={setApproveOpen}
        onFinish={handleApproveFinish}
      >
        <Alert
          showIcon
          type="warning"
          message={labels.approveWarning}
          description={labels.approveDescription}
          style={{ marginBottom: 16 }}
        />
        {missingReasons.map((line) => (
          <ProFormText
            key={line.id}
            name={['reasons', line.id]}
            label={`${countLineLabel(
              line,
              capabilities.getOwnerPresentation,
            )}　差异 ${capabilities.formatQuantity(line.varianceQty)}　${
              labels.differenceReason
            }`}
            fieldProps={{ maxLength: capabilities.validation.reasonMaxLength }}
            rules={[
              { required: true, whitespace: true, message: '请填写差异原因' },
            ]}
          />
        ))}
        {capabilities.renderBusinessDateField({
          name: 'businessDate',
          label: labels.approveDateLabel,
          extra: labels.approveDateExtra,
          required: true,
          initialValue: capabilities.getBusinessDateInitialValue(),
          disabledDate: capabilities.isBusinessDateDisabled,
        })}
      </ModalForm>

      <ModalForm<StockCountReasonFormValues & StockCountBusinessDateFormValues>
        key={`reverse-${detail?.id ?? 'empty'}`}
        title={labels.reverseTitle}
        open={reverseOpen}
        modalProps={{ destroyOnHidden: true }}
        onOpenChange={setReverseOpen}
        onFinish={handleReverseFinish}
      >
        <Alert
          showIcon
          type="warning"
          message={labels.reverseWarning}
          description={labels.reverseDescription}
          style={{ marginBottom: 16 }}
        />
        {capabilities.renderBusinessDateField({
          name: 'businessDate',
          label: labels.reverseDateLabel,
          extra: labels.reverseDateExtra,
          required: true,
          initialValue: capabilities.getBusinessDateInitialValue(),
          disabledDate: capabilities.isBusinessDateDisabled,
        })}
        <ProFormTextArea
          name="reason"
          label={labels.reverseReason}
          rules={[
            {
              required: true,
              whitespace: true,
              message: labels.reverseReasonRequired,
            },
          ]}
          fieldProps={{
            rows: 3,
            maxLength: capabilities.validation.reasonMaxLength,
            showCount: true,
          }}
        />
      </ModalForm>

      <ModalForm<StockCountReasonFormValues>
        title={labels.cancelTitle}
        open={cancelOpen}
        modalProps={{ destroyOnHidden: true }}
        onOpenChange={setCancelOpen}
        onFinish={handleCancelFinish}
      >
        <ProFormTextArea
          name="reason"
          label={labels.cancelReason}
          rules={[
            {
              required: true,
              whitespace: true,
              message: labels.cancelReasonRequired,
            },
          ]}
          fieldProps={{ rows: 3 }}
        />
      </ModalForm>
    </>
  );
}
