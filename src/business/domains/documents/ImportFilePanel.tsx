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
  extends ImportWorkbenchScope,
    Pick<
      ImportWorkbenchOptions,
      'scopeIds' | 'onComplete' | 'renderReceiptActions'
    > {
  fileLabel: string;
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
  fileLabel,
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
  const [mappingOpen, setMappingOpen] = useState(false);
  const [sheetName, setSheetName] = useState<string>();
  const [countedAt, setCountedAt] = useState<string>();
  const [allowWarnings, setAllowWarnings] = useState(false);
  const [filter, setFilter] = useState<'all' | 'error' | 'update' | 'warning'>(
    'all',
  );
  const [changed, setChanged] = useState(false);
  const generation = useRef(0);
  const summaryRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);
  const needsUpdates = mode === 'update' || mode === 'upsert';
  const fieldRequest = api?.requestFields;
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

  if (!api) return <Alert type="error" title="导入服务未配置" />;
  const scope: ImportWorkbenchScope = {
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
      setFile(source);
      setPreview(undefined);
      setRows([]);
      setResult(undefined);
      setAllowWarnings(false);
      setFilter('all');
      setChanged(false);
      onPending?.(true);
      if (fresh) {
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
        columnMappings: fresh ? undefined : mappings,
        sheetName: fresh ? sheet : sheetName,
      });
      if (!active()) return;
      const fullRows = await completePreviewRows(api, response, active);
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
    setError('');
    setFile(undefined);
    setRows([]);
    setResult(undefined);
    setPreview(undefined);
    setSheetName(undefined);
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
        scopeIds: update || mode === 'fill' ? scopeIds : undefined,
      });
      if (active())
        downloadBlob(
          response,
          `${fileLabel}_${
            update ? '待更新数据' : templateLabel.replace(/^下载/, '')
          }.xlsx`,
        );
    });
  const requestFeedback = () =>
    run('feedback', async (active) => {
      if (!api.requestFeedback || !preview?.jobId) return;
      const response = await api.requestFeedback({ id: preview.jobId });
      if (active()) downloadBlob(response, `${fileLabel}_校对表.xlsx`);
    });
  const writable = fields.filter((field) => field.writable);
  const jobId = preview?.jobId;
  const changedRows = rows.filter(hasImportChange);
  const errors = preview?.summary?.errorRows ?? 0;
  const warnings = preview?.summary?.warningRows ?? 0;
  const mustConfirm = Boolean(warnings || preview?.needsCountConfirmation);
  const canApply = Boolean(
    jobId &&
      !changed &&
      requestedFields?.length !== 0 &&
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
        if (active() && applied) nextFile();
        return;
      }
      const response = await api.execute({
        id: jobId,
        allowWarnings,
        planVersion: preview.planVersion,
        clientRequestId: preview.planVersion != null ? jobId : undefined,
      });
      if (!active()) return;
      const imported = response.importedRows ?? 0;
      if (!mode && response.errors?.length && !imported) {
        setError(response.errors.join('、'));
        return;
      }
      setResult(response);
      setFilter('all');
      onComplete?.(response);
      if (!response.errors?.length) {
        if (!mode) message.success(`已导入 ${imported} 行`);
        onSuccess?.();
      }
    });
  const blocked = !!busy || disabled;
  const visibleRows =
    filter === 'all'
      ? rows
      : rows.filter((row) =>
          filter === 'warning'
            ? row.status === 'warning'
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
          {mode === 'update' && (
            <Button
              disabled={
                blocked || (!requestedFields?.length && requestedFields != null)
              }
              onClick={() => requestTemplate(true)}
            >
              {scopeIds?.length
                ? `下载所选 ${scopeIds.length} 条`
                : '下载待更新数据'}
            </Button>
          )}
          {mode === 'update' && !!scopeIds?.length && (
            <Typography.Text>
              下载范围按勾选记录，更新范围按上传文件
            </Typography.Text>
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
              onClick={requestFeedback}
            >
              下载校对表
            </Button>
          )}
      </Space>
      {!result && preview?.sheetNames && preview.sheetNames.length > 1 && (
        <Space wrap>
          <span>数据工作表</span>
          <Select
            aria-label="数据工作表"
            placeholder="请选择工作表"
            disabled={blocked}
            value={sheetName}
            style={{ width: 200 }}
            options={preview.sheetNames.map((name) => ({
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
              {mappings.map(({ source, target }, index) => (
                <Space key={index} wrap>
                  <Typography.Text>{source}</Typography.Text>
                  <Select
                    aria-label={`${source} 对应字段`}
                    value={target}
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
                      setMappings(
                        mappings.map((entry, i) =>
                          i === index ? { source, target: value } : entry,
                        ),
                      );
                      setChanged(true);
                    }}
                  />
                </Space>
              ))}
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
        {error && <Alert type="error" showIcon title={error} />}
        {preview?.summary && jobId && !result && (
          <Space wrap>
            <Button
              size="small"
              type={filter === 'all' ? 'primary' : 'default'}
              onClick={() => setFilter('all')}
            >
              全部 {rows.length}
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
                type={filter === 'warning' ? 'primary' : 'default'}
                onClick={() => setFilter('warning')}
              >
                警告 {warnings}
              </Button>
            )}
            {changed && (
              <Typography.Text type="warning">
                已更改，请重新预览
              </Typography.Text>
            )}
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
                {submitText} {changedRows.length} 行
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
                    result.importedRows
                      ? '请下载校对表，只重新导入未成功的记录'
                      : '请下载校对表，修正后重新导入',
                  ].join('。')
                : undefined
            }
            action={renderReceiptActions?.(result)}
          />
        )}
      </div>
      {preview && rows.length > 0 && (
        <ImportPreviewTable
          key={filter}
          fields={columns}
          rows={visibleRows}
          receipts={result?.receipts}
        />
      )}
    </Flex>
  );
}
