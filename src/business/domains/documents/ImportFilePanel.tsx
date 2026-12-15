import { DownloadOutlined, UploadOutlined } from '@ant-design/icons';
import {
  Alert,
  App,
  Button,
  Checkbox,
  DatePicker,
  Flex,
  Select,
  Space,
  Typography,
  Upload,
} from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useImportWorkbenchCapabilities } from '../../providers/BusinessUiProvider';
import { downloadBlob } from '../../utils/downloadBlob';
import { ImportPreviewTable } from './ImportPreviewTable';
import { useImportRecovery } from './useImportRecovery';
import {
  completePreviewRows,
  fileToBase64,
  hasImportChange,
  importAction,
} from './import-workbench-rows';
import type {
  ImportWorkbenchAppliedRows,
  ImportWorkbenchColumnMapping,
  ImportWorkbenchField,
  ImportWorkbenchOptions,
  ImportWorkbenchPreview,
  ImportWorkbenchResult,
  ImportWorkbenchRow,
  ImportWorkbenchScope,
} from './import-workbench-types';

interface ImportFilePanelProps
  extends
    ImportWorkbenchScope,
    Pick<
      ImportWorkbenchOptions,
      | 'scopeIds'
      | 'updateFilter'
      | 'updateTotal'
      | 'updatePartSize'
      | 'onComplete'
      | 'renderReceiptActions'
    > {
  fileLabel: string;
  initialFile?: File;
  onOpenOrder?: (id: string, file: File) => void;
  uploadLabel?: string;
  templateLabel?: string;
  allowWarningsByDefault?: boolean;
  disabled?: boolean;
  onApplyRows?: (input: ImportWorkbenchAppliedRows) => Promise<boolean>;
  onSuccess?: () => void;
  onBusy?: (busy: boolean) => void;
  onPending?: (pending: boolean) => void;
}

function messageFor(error: unknown) {
  return error instanceof Error ? error.message : '请求失败，请重试';
}

/**
 * @sunxu-layer business
 * @sunxu-domain documents
 * @sunxu-reason One server preview and correction workflow for list imports and in-place document line entry.
 */
export function ImportFilePanel({
  targetType,
  profileId,
  context,
  mode,
  scopeIds,
  updateFilter,
  updateTotal,
  updatePartSize,
  fileLabel,
  initialFile,
  onOpenOrder,
  uploadLabel = '选择 Excel',
  templateLabel = '下载模板',
  allowWarningsByDefault,
  disabled,
  onComplete,
  onApplyRows,
  onSuccess,
  renderReceiptActions,
  onBusy,
  onPending,
}: ImportFilePanelProps) {
  const api = useImportWorkbenchCapabilities();
  const { message } = App.useApp();
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState<
    'preview' | 'template' | 'feedback' | 'submit'
  >();
  const [error, setError] = useState('');
  const [result, setResult] = useState<ImportWorkbenchResult>();
  const [rows, setRows] = useState<ImportWorkbenchRow[]>([]);
  const [preview, setPreview] = useState<ImportWorkbenchPreview>();
  const [fields, setFields] = useState<ImportWorkbenchField[]>([]);
  const [requestedFields, setRequestedFields] = useState<string[]>();
  const [mappings, setMappings] = useState<ImportWorkbenchColumnMapping[]>();
  const [edits, setEdits] = useState<ImportWorkbenchColumnMapping[]>([]);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [confirmedCodes, setConfirmedCodes] = useState<string[]>([]);
  const [warningFilter, setWarningFilter] = useState<string>();
  const [mappingOpen, setMappingOpen] = useState(false);
  const [sheetName, setSheetName] = useState<string>();
  const [countedAt, setCountedAt] = useState<string>();
  const [allowWarnings, setAllowWarnings] = useState(false);
  const [part, setPart] = useState(1);
  const size = updatePartSize && updatePartSize > 0 ? updatePartSize : 0;
  const updateCountTotal = scopeIds?.length || updateTotal || 0;
  const partCount =
    mode === 'update' && size ? Math.ceil(updateCountTotal / size) : 0;
  const split = partCount > 1;
  const selectedIds = split
    ? scopeIds?.slice((part - 1) * size, part * size)
    : scopeIds;
  const [filter, setFilter] = useState<'all' | 'error' | 'update' | 'warning'>(
    'all',
  );
  const [changed, setChanged] = useState(false);
  const generation = useRef(0);
  const summaryRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);
  const needsUpdates = mode === 'update' || mode === 'upsert';
  const fieldRequest = api?.requestFields;
  const recovery = useImportRecovery(
    api?.requestRecent,
    { targetType, mode, context },
    !file && !result,
    (response) => {
      setError('');
      setResult(response);
      setFilter('all');
      if (preview?.jobId)
        api?.acknowledgeResult?.(preview.jobId, { targetType, mode, context });
      onComplete?.(response);
      if (!response.errors?.length) onSuccess?.();
    },
  );
  const { recent } = recovery;
  useEffect(() => {
    const version = ++generation.current;
    if (needsUpdates && fieldRequest) {
      void fieldRequest({ targetType })
        .then((next) => {
          if (version === generation.current) setFields(next);
        })
        .catch((reason: unknown) => {
          if (version === generation.current) setError(messageFor(reason));
        });
    }
    return () => {
      generation.current++;
    };
  }, [needsUpdates, fieldRequest, targetType]);
  useEffect(() => {
    if (error || preview?.summary?.errorRows) summaryRef.current?.focus();
  }, [error, preview]);

  // 仅在原单第一次接到文件时预检。严格模式卸载重放时取消上一次调度。
  const received = useRef<File | undefined>(undefined);
  const readyForFile = !!api && !disabled;
  useEffect(() => {
    if (!readyForFile || !initialFile || received.current === initialFile)
      return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      received.current = initialFile;
      void check(initialFile, true);
    });
    return () => {
      active = false;
    };
  }, [initialFile, readyForFile]);

  if (!api) return <Alert type="error" title="导入服务未配置" />;
  const scope: ImportWorkbenchScope = {
    ...(mode === 'update' ? updateFilter : undefined),
    targetType,
    profileId,
    mode,
    context: countedAt ? { ...context, countedAt } : context,
    updateFields: needsUpdates ? requestedFields : undefined,
  };
  const run = async (
    kind: NonNullable<typeof busy>,
    action: (active: () => boolean) => Promise<void>,
  ) => {
    if (busyRef.current) return;
    const version = generation.current;
    const active = () => generation.current === version;
    busyRef.current = true;
    setBusy(kind);
    onBusy?.(true);
    setError('');
    try {
      await action(active);
    } catch (reason: unknown) {
      if (active()) setError(messageFor(reason));
    } finally {
      busyRef.current = false;
      if (active()) {
        setBusy(undefined);
        onBusy?.(false);
      }
    }
  };
  const check = (source: File, fresh = false, sheet?: string) =>
    run('preview', async (active) => {
      recovery.clear();
      setConfirmedCodes([]);
      setWarningFilter(undefined);
      setFile(source);
      setPreview(undefined);
      setRows([]);
      setResult(undefined);
      setAllowWarnings(false);
      setFilter('all');
      setChanged(false);
      onPending?.(true);
      if (fresh) {
        if (!sheet) setSheetNames([]);
        setEdits([]);
        setMappings(undefined);
        setMappingOpen(false);
        setCountedAt(undefined);
        setSheetName(sheet);
      }
      if (!(mode ? /\.xlsx$/i : /\.xlsx?$/i).test(source.name) || !source.size)
        throw new Error(
          mode ? '请选择非空的 .xlsx 文件' : '请选择非空的 Excel 文件',
        );
      if (mode && source.size > 10 * 1024 * 1024)
        throw new Error('文件超过 10 MB，请按完整业务分组拆分后上传');
      const base64 = await fileToBase64(source);
      if (!active()) return;
      const response = await api.preview({
        ...scope,
        context: fresh ? context : scope.context,
        base64,
        fileName: source.name,
        columnMappings: fresh || !edits.length ? undefined : edits,
        scopeIds: mode === 'update' ? selectedIds : undefined,
        sheetName: fresh ? sheet : sheetName,
      });
      if (!active()) return;
      if (response.sheetNames?.length) setSheetNames(response.sheetNames);
      const fullRows =
        !mode &&
        !response.summary?.errorRows &&
        !response.summary?.warningRows &&
        response.rows?.length
          ? response.rows
          : await completePreviewRows(api, response, active);
      if (!active()) return;
      setRows(fullRows);
      setPreview(response);
      if (response.fields?.length) setFields(response.fields);
      if (response.headers?.length) {
        const mapped = response.headers.map((source) => ({
          source,
          target:
            response.mappings?.find((m) => m.source === source)?.target ?? '',
        }));
        setMappings(mapped);
        setMappingOpen(
          Boolean(
            response.needsMapping ||
            (response.summary?.errorRows && mapped.some((m) => !m.target)),
          ),
        );
      }
      if (!mode) setAllowWarnings(allowWarningsByDefault ?? true);
      if (response.summary?.errorRows) setFilter('error');
    });

  const nextFile = () => {
    recovery.clear();
    setConfirmedCodes([]);
    setWarningFilter(undefined);
    setError('');
    setFile(undefined);
    setRows([]);
    setResult(undefined);
    setPreview(undefined);
    setSheetName(undefined);
    setSheetNames([]);
    setEdits([]);
    setMappings(undefined);
    setCountedAt(undefined);
    setChanged(false);
    onPending?.(false);
  };
  const requestTemplate = (update = false) =>
    run('template', async (active) => {
      const response = await api.requestTemplate({
        ...scope,
        ...(update ? { templateKind: 'update' } : {}),
        updatePart: update && split && !scopeIds?.length ? part : undefined,
        scopeIds: update ? selectedIds : mode === 'fill' ? scopeIds : undefined,
      });
      if (active())
        downloadBlob(
          response,
          `${fileLabel}_${
            update
              ? split
                ? `待更新数据_第${part}包`
                : '待更新数据'
              : templateLabel.replace(/^下载/, '')
          }.xlsx`,
        );
    });
  const requestFeedback = (id = preview?.jobId) =>
    run('feedback', async (active) => {
      if (!api.requestFeedback || !id) return;
      const response = await api.requestFeedback({ id });
      if (active()) downloadBlob(response, `${fileLabel}_校对表.xlsx`);
    });
  const writable = fields.filter((field) => field.writable);
  const jobId = preview?.jobId;
  const changedRows = rows.filter(hasImportChange);
  const totalRows = preview?.summary?.totalRows ?? rows.length;
  const sampleOnly = !mode && totalRows > rows.length;
  const applyCount = sampleOnly ? totalRows : changedRows.length;
  const errors = preview?.summary?.errorRows ?? 0;
  const warnings = preview?.summary?.warningRows ?? 0;
  const groups = preview?.warningGroups ?? [];
  const activeGroup = groups.find((g) => g.code === warningFilter);
  const groupRows = activeGroup ? new Set(activeGroup.sourceRowNos) : undefined;
  const mustConfirm = Boolean(
    preview?.needsCountConfirmation || (warnings && !groups.length),
  );
  const groupsConfirmed = groups.every((g) => confirmedCodes.includes(g.code));
  const openReceipt = () =>
    run('feedback', async (active) => {
      if (!recent?.result) return;
      const response = recent.result;
      const [savedRows, savedFields] = await Promise.all([
        completePreviewRows(
          api,
          { jobId: recent.id, summary: { totalRows: recent.totalRows } },
          active,
        ),
        api.requestFields?.({ targetType }),
      ]);
      if (!active()) return;
      setRows(savedRows);
      setPreview({ jobId: recent.id, fields: savedFields });
      setResult(response);
      setFilter('all');
      api.acknowledgeResult?.(recent.id, scope);
      recovery.clear();
      onComplete?.(response);
      if (!response.errors?.length) onSuccess?.();
    });
  const canApply = Boolean(
    jobId &&
    !changed &&
    requestedFields?.length !== 0 &&
    groupsConfirmed &&
    !recovery.checking &&
    !preview?.needsMapping &&
    !preview?.needsCountedAt &&
    !result &&
    changedRows.length &&
    !errors &&
    !rows.some((row) => importAction(row) === 'error') &&
    (!mustConfirm || allowWarnings),
  );
  const submit = () =>
    run('submit', async (active) => {
      if (!canApply || !jobId || !preview) return;
      if (mode === 'fill') {
        if (!onApplyRows) throw new Error('请从原单导入明细');
        const applied = await onApplyRows({
          jobId,
          planVersion: preview.planVersion,
          rows: changedRows,
          countedAt,
        });
        if (active() && applied) {
          recovery.clear();
          nextFile();
        }
        return;
      }
      let response: ImportWorkbenchResult;
      try {
        response = await api.execute(
          {
            id: jobId,
            allowWarnings: groups.length ? groupsConfirmed : allowWarnings,
            confirmedWarningCodes: groups.length ? confirmedCodes : undefined,
            planVersion: preview.planVersion,
            clientRequestId: preview.planVersion != null ? jobId : undefined,
          },
          scope,
        );
      } catch (reason) {
        if (active() && mode && api.requestRecent) recovery.track(jobId);
        throw reason;
      }
      if (!active()) return;
      const imported = response.importedRows ?? 0;
      if (mode) api.acknowledgeResult?.(jobId, scope);

      recovery.clear();
      setResult(response);
      setFilter('all');
      onComplete?.(response);
      if (!mode && response.errors?.length) {
        // 旧目标有的只回报成功数，必须查询已保存的逐行状态，不能由计数猜测。
        setRows([]);
        const savedRows = await completePreviewRows(
          api,
          { jobId, summary: preview.summary },
          active,
        );
        if (active()) setRows(savedRows);
      }
      if (!response.errors?.length) {
        if (!mode) message.success(`已导入 ${imported} 行`);
        onSuccess?.();
      }
    });
  const blocked = !!busy || disabled || recovery.checking;
  const visibleRows =
    filter === 'all'
      ? rows
      : rows.filter((row) =>
          filter === 'warning'
            ? row.status === 'warning' &&
              (!groupRows || groupRows.has(row.sourceRowNo))
            : importAction(row) === filter,
        );
  const resultFields = preview?.fields ?? fields;
  const columns = resultFields.slice();
  const materialKeys = [
    ['materialName', '物料名称'],
    ['materialCode', '物料编码'],
    ['materialSpec', '规格'],
    ['unit', '单位'],
    ['qty', '期初数量'],
    ['actualQty', '实盘数量'],
    ['_registeredQty', '同仓原登记量'],
    ['_resultQty', '同仓登记后合计'],
  ];
  for (const [key, label] of materialKeys.reverse()) {
    const index = columns.findIndex((field) => field.key === key);
    columns.unshift(index < 0 ? { key, label } : columns.splice(index, 1)[0]);
  }
  const updateCount = rows.filter(
    (row) => importAction(row) === 'update',
  ).length;
  const createCount = rows.filter(
    (row) => importAction(row) === 'create',
  ).length;
  const skipped = rows.filter((row) => importAction(row) === 'skipped').length;
  const unchanged = rows.filter(
    (row) => importAction(row) === 'unchanged',
  ).length;
  const batches =
    mode === 'opening'
      ? new Set(
          changedRows.map((row) => row.mappedJson?.batchNo).filter(Boolean),
        ).size
      : 0;
  const submitText =
    mode === 'fill'
      ? '带入'
      : mode === 'opening'
        ? '登记期初'
        : mode === 'update'
          ? '确认更新'
          : mode === 'create'
            ? '确认新增'
            : '确认导入';
  const countSelected = mode === 'fill' && !!scopeIds?.length;
  return (
    <Flex vertical gap="small" style={{ minWidth: 0 }}>
      {needsUpdates && writable.length > 0 && !result && (
        <Space wrap>
          <span>更新列</span>
          <Select
            mode="multiple"
            maxTagCount="responsive"
            aria-label="更新列"
            style={{ width: 'min(320px,60vw)' }}
            disabled={blocked}
            value={requestedFields ?? writable.map((f) => f.key)}
            options={writable.map((f) => ({ value: f.key, label: f.label }))}
            onChange={(values) => {
              setRequestedFields(values);
              setChanged(true);
            }}
          />
          {requestedFields?.length === 0 && (
            <Typography.Text type="warning">
              请至少选择一个更新列
            </Typography.Text>
          )}
          {split && (
            <Select
              aria-label="待更新数据分包"
              value={part}
              disabled={blocked || !!file}
              onChange={setPart}
              style={{ width: 'min(328px, 66vw)' }}
              options={Array.from({ length: partCount }, (_, index) => ({
                value: index + 1,
                label: `第 ${index + 1}/${partCount} 包 · ${index * size + 1}–${Math.min((index + 1) * size, updateCountTotal)} 条（共 ${updateCountTotal} 条）`,
              }))}
            />
          )}
          {mode === 'update' && (
            <Button
              disabled={
                blocked || (!requestedFields?.length && requestedFields != null)
              }
              onClick={() => requestTemplate(true)}
            >
              {split
                ? `下载本包 ${Math.min(size, updateCountTotal - (part - 1) * size)} 条`
                : scopeIds?.length
                  ? `下载所选 ${scopeIds.length} 条`
                  : updateTotal != null
                    ? `下载${updateFilter ? '当前筛选' : '全部'} ${updateTotal} 条`
                    : '下载待更新数据'}
            </Button>
          )}
          {mode === 'update' && !!scopeIds?.length && (
            <Typography.Text>仅更新已选记录</Typography.Text>
          )}
        </Space>
      )}
      <Space wrap>
        {!result && (
          <>
            <Button
              disabled={blocked || requestedFields?.length === 0}
              icon={<DownloadOutlined />}
              loading={busy === 'template'}
              onClick={() => requestTemplate()}
            >
              {countSelected
                ? `${templateLabel}（已选 ${scopeIds?.length} 行）`
                : templateLabel}
            </Button>
            <Upload
              accept={mode ? '.xlsx' : '.xlsx,.xls'}
              disabled={blocked || requestedFields?.length === 0}
              maxCount={1}
              showUploadList={false}
              beforeUpload={(source) => {
                void check(source, true);
                return Upload.LIST_IGNORE;
              }}
            >
              <Button
                disabled={blocked || requestedFields?.length === 0}
                loading={busy === 'preview'}
                icon={<UploadOutlined />}
              >
                {file ? '重新上传' : uploadLabel}
              </Button>
            </Upload>
          </>
        )}
        {file && (
          <Typography.Text style={{ overflowWrap: 'anywhere' }}>
            {file.name}
          </Typography.Text>
        )}
        {file && !result && (
          <Button type="text" disabled={blocked} onClick={nextFile}>
            取消导入
          </Button>
        )}
        {result && (
          <Button disabled={blocked} onClick={nextFile}>
            {result.errors?.length ? '重新导入' : '继续导入'}
          </Button>
        )}
        {file &&
          !result &&
          (changed ||
            !!error ||
            !!preview?.needsMapping ||
            !!preview?.needsCountedAt) && (
            <Button
              disabled={blocked || requestedFields?.length === 0}
              onClick={() => check(file)}
            >
              重新预览
            </Button>
          )}
        {mode &&
          jobId &&
          api.requestFeedback &&
          (errors > 0 || !!result?.errors?.length) && (
            <Button
              loading={busy === 'feedback'}
              disabled={blocked}
              onClick={() => requestFeedback()}
            >
              下载校对表
            </Button>
          )}
      </Space>
      {!result && recovery.unreachable && (
        <Alert
          showIcon
          type="warning"
          title={
            recovery.checking
              ? '暂时无法核对执行结果，请勿重复导入'
              : '暂时无法获取上次导入结果'
          }
          action={<Button onClick={recovery.retry}>重新查询</Button>}
        />
      )}
      {!result && recovery.checking && !recovery.unreachable && (
        <div role="status">
          <Button
            type="link"
            onClick={recovery.retry}
            style={{
              height: 'auto',
              whiteSpace: 'normal',
              overflowWrap: 'anywhere',
            }}
          >
            {recent?.processing
              ? `正在导入 ${recent.fileName} · ${recent.updatedAt}`
              : '正在核对导入结果'}{' '}
            · 刷新
          </Button>
        </div>
      )}
      {!file &&
        !result &&
        recent &&
        !recovery.checking &&
        !recent.unsubmitted &&
        (recent.result || api.requestFeedback) && (
          <Button
            type="link"
            style={{
              alignSelf: 'start',
              maxWidth: '100%',
              height: 'auto',
              whiteSpace: 'normal',
              overflowWrap: 'anywhere',
            }}
            disabled={blocked}
            onClick={() =>
              recent.result ? openReceipt() : requestFeedback(recent.id)
            }
          >
            {recent.result
              ? `查看上次结果（已导入 ${recent.result.importedRows ?? 0} 行）`
              : '下载上次校对表'}{' '}
            · {recent.fileName} · {recent.updatedAt}
          </Button>
        )}
      {!file && !result && recent?.unsubmitted && (
        <Alert
          type="info"
          showIcon
          title={`${recent.fileName} 尚未写入，请重新上传核对`}
        />
      )}
      {file && preview?.redirectOrder && (
        <Alert
          type="info"
          showIcon
          title={`此表属于盘点单 ${preview.redirectOrder.countNo}`}
          action={
            onOpenOrder && (
              <Button
                disabled={blocked}
                onClick={() => {
                  const id = preview.redirectOrder?.id;
                  if (id)
                    void run('preview', async () => {
                      await onOpenOrder(id, file);
                    });
                }}
              >
                转到原单预览
              </Button>
            )
          }
        />
      )}
      {!result && sheetNames.length > 1 && (
        <Space wrap>
          <span>数据工作表</span>
          <Select
            aria-label="数据工作表"
            placeholder="请选择工作表"
            disabled={blocked}
            value={sheetName}
            style={{ width: 200 }}
            options={sheetNames.map((name) => ({
              value: name,
              label: name,
            }))}
            onChange={(name) => {
              if (file) void check(file, true, name);
            }}
          />
        </Space>
      )}
      {preview?.needsCountedAt && (
        <Space wrap>
          <span>现场开始盘点时间</span>
          <DatePicker
            showTime
            disabledDate={(day) => day.isAfter(Date.now(), 'day')}
            aria-label="现场开始盘点时间"
            disabled={blocked}
            onChange={(value) => {
              setCountedAt(value?.format('YYYY-MM-DD HH:mm:ss'));
              setChanged(true);
            }}
          />
        </Space>
      )}
      {mappings?.length && preview && resultFields.length && !result ? (
        <>
          <Button
            type="link"
            style={{ alignSelf: 'start' }}
            disabled={blocked}
            onClick={() => setMappingOpen((value) => !value)}
          >
            {mappingOpen ? '收起列匹配' : '调整列匹配'}
          </Button>
          {mappingOpen && (
            <Flex wrap gap="small">
              {mappings.map(({ source, target }, index) => {
                const samples = new Set<string>();
                for (const row of rows) {
                  const value = row.rawJson?.[source];
                  if (value != null && String(value).trim())
                    samples.add(String(value).slice(0, 80));
                  if (samples.size === 2) break;
                }
                return (
                  <Space key={index} wrap>
                    <Flex vertical style={{ maxWidth: 210 }}>
                      <Typography.Text ellipsis={{ tooltip: true }}>
                        {source}
                      </Typography.Text>
                      {!!samples.size && (
                        <Typography.Text
                          type="secondary"
                          ellipsis={{ tooltip: true }}
                        >
                          {[...samples].join('、')}
                        </Typography.Text>
                      )}
                    </Flex>
                    <Select
                      aria-label={`${source} 对应字段`}
                      placeholder="选择字段"
                      value={
                        target ||
                        (edits.some((item) => item.source === source)
                          ? ''
                          : undefined)
                      }
                      style={{ width: 160 }}
                      disabled={blocked}
                      options={[
                        { value: '', label: '忽略' },
                        ...resultFields.map((field) => ({
                          value: field.key,
                          label: field.label,
                        })),
                      ]}
                      onChange={(value) => {
                        setEdits((previous) => [
                          ...previous.filter((item) => item.source !== source),
                          { source, target: value },
                        ]);
                        setMappings(
                          mappings.map((entry, i) =>
                            i === index ? { source, target: value } : entry,
                          ),
                        );
                        setChanged(true);
                      }}
                    />
                  </Space>
                );
              })}
            </Flex>
          )}
        </>
      ) : null}
      <div
        tabIndex={-1}
        ref={summaryRef}
        role={error || errors ? 'alert' : 'status'}
        aria-live="polite"
      >
        {error && !recovery.checking && (
          <Alert type="error" showIcon title={error} />
        )}
        {preview?.summary && jobId && !result && (
          <Space wrap>
            <Button
              size="small"
              type={filter === 'all' ? 'primary' : 'default'}
              onClick={() => setFilter('all')}
            >
              {sampleOnly
                ? `预览前 ${rows.length} 行，共 ${totalRows} 行`
                : `全部 ${rows.length}`}
            </Button>
            {createCount > 0 && <span>新增 {createCount}</span>}
            {updateCount > 0 && (
              <Button
                size="small"
                type={filter === 'update' ? 'primary' : 'default'}
                onClick={() => setFilter('update')}
              >
                更新 {updateCount}
              </Button>
            )}
            {batches > 0 && <span>批号 {batches}</span>}
            {skipped > 0 && <span>跳过 {skipped}</span>}
            {unchanged > 0 && <span>未变更 {unchanged}</span>}
            {errors > 0 && (
              <Button
                size="small"
                danger
                type={filter === 'error' ? 'primary' : 'default'}
                onClick={() => setFilter('error')}
              >
                错误 {errors}
              </Button>
            )}
            {warnings > 0 && (
              <Button
                size="small"
                type={
                  filter === 'warning' && !activeGroup ? 'primary' : 'default'
                }
                onClick={() => {
                  setWarningFilter(undefined);
                  setFilter('warning');
                }}
              >
                警告 {warnings}
              </Button>
            )}
            {changed && (
              <Typography.Text type="warning">
                已更改，请重新预览
              </Typography.Text>
            )}
            {!!groups.length &&
              !errors &&
              !!changedRows.length &&
              groups.map((group) => (
                <Space key={group.code} size={2} wrap>
                  <Checkbox
                    checked={confirmedCodes.includes(group.code)}
                    disabled={blocked || changed}
                    onChange={(e) =>
                      setConfirmedCodes((current) =>
                        e.target.checked
                          ? [...current, group.code]
                          : current.filter((code) => code !== group.code),
                      )
                    }
                  >
                    确认{group.label}
                  </Checkbox>
                  <Button
                    type={
                      filter === 'warning' && activeGroup?.code === group.code
                        ? 'primary'
                        : 'link'
                    }
                    size="small"
                    aria-label={`查看${group.label} ${group.sourceRowNos.length} 行`}
                    onClick={() => {
                      setWarningFilter(group.code);
                      setFilter('warning');
                    }}
                  >
                    {group.sourceRowNos.length} 行
                  </Button>
                </Space>
              ))}
            {mustConfirm && !!changedRows.length && !errors && (
              <Checkbox
                checked={allowWarnings}
                disabled={blocked}
                onChange={(event) => setAllowWarnings(event.target.checked)}
              >
                {preview.needsCountConfirmation
                  ? '确认数据来自本次盘点'
                  : '已核对警告，继续导入'}
              </Checkbox>
            )}
            {changedRows.length > 0 && (
              <Button
                type="primary"
                disabled={blocked || !canApply}
                loading={busy === 'submit'}
                onClick={submit}
              >
                {submitText} {applyCount} 行
              </Button>
            )}
          </Space>
        )}
        {result && (
          <Alert
            type={result.errors?.length ? 'warning' : 'success'}
            showIcon
            title={`已导入 ${result.importedRows ?? 0} 行${
              skipped > 0 ? '，跳过 ' + skipped + ' 行' : ''
            }${unchanged > 0 ? '，未变更 ' + unchanged + ' 行' : ''}`}
            description={
              result.errors?.length
                ? [
                    result.errors.join('、'),
                    mode && api.requestFeedback
                      ? result.importedRows
                        ? '请下载校对表，只重新导入未成功的记录'
                        : '请下载校对表，修正后重新导入'
                      : result.importedRows
                        ? '请核对已导入结果，只重新上传未成功的记录'
                        : '请修正后重新上传',
                  ].join('。')
                : undefined
            }
            action={renderReceiptActions?.(result)}
          />
        )}
      </div>
      {preview && rows.length > 0 && (
        <ImportPreviewTable
          key={filter === 'warning' ? filter + (warningFilter ?? '') : filter}
          fields={columns}
          rows={visibleRows}
          receipts={result?.receipts}
        />
      )}
    </Flex>
  );
}
