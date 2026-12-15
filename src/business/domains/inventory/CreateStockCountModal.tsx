import {
  ProFormDatePicker,
  ProFormSelect,
  ProFormTextArea,
} from '@ant-design/pro-components';
import { App, Col, ConfigProvider, Form, Row, Typography } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { DocumentModalForm } from '../documents/DocumentModalForm';
import { StockCountLineFormList } from './StockCountLineFormList';
import { StockCountScopeImport } from './StockCountScopeImport';
import type {
  CreateStockCountModalProps,
  StockCountCreateFormValues,
  StockCountLineFormValue,
} from './stock-count-document-components-types';
import { countImportJobIds, useCountRequestKey } from './stock-count-import';

function earliestActual(lines: StockCountLineFormValue[]) {
  const filled = lines.filter((line) => line.actualQty != null);
  const time = filled
    .map((line) => line.countedAt)
    .filter((value): value is string => !!value)
    .sort()[0];
  return { filled, time };
}

/**
 * @sunxu-layer business
 * @sunxu-domain inventory
 * @sunxu-reason Original count form for whole-warehouse, manual and file-based counting, with a single authorized creation request.
 */
export function CreateStockCountModal({
  open,
  onOpenChange,
  onOpenOrder,
  onCreated,
  capabilities,
  initialWarehouseId,
  initialLocationId,
  initialCountMode,
  initialLines,
  focusImport,
}: CreateStockCountModalProps) {
  const [form] = Form.useForm<StockCountCreateFormValues>();
  const [pending, setPending] = useState(false);
  const [hasImported, setHasImported] = useState(false);
  const { imports, labels } = capabilities;
  const { message } = App.useApp();
  const requestKey = useCountRequestKey(imports, open);
  const scopeRef = useRef<HTMLDivElement>(null);
  const warehouseId = Form.useWatch('warehouseId', form);
  const locationId = Form.useWatch('locationId', form);
  const countMode = Form.useWatch('countMode', form);
  // The compact imported rows do not register individual form controls.
  const lines: StockCountLineFormValue[] =
    Form.useWatch('lines', { form, preserve: true }) ?? [];
  const { filled, time } = earliestActual(lines);
  const scopeKey = JSON.stringify([warehouseId, locationId, countMode]);
  useEffect(() => {
    setPending(false);
  }, [scopeKey]);
  const hasImportedRows = lines.some((line) => line.importJobId);
  const initialValues = useRef<StockCountCreateFormValues>({});
  if (!open) initialValues.current = {};
  else if (!initialValues.current.countDate)
    initialValues.current = {
      countMode: initialCountMode || capabilities.defaultCountMode,
      countDate: capabilities.getCurrentCountDate(),
      warehouseId: initialWarehouseId,
      locationId: initialLocationId,
      lines: initialLines,
    };
  if (!capabilities.permissions.canCreate) return null;
  return (
    <DocumentModalForm<StockCountCreateFormValues>
      title={labels.title}
      open={open}
      form={form}
      width={960}
      initialValues={initialValues.current}
      submitter={{
        searchConfig: {
          submitText: filled.length ? '创建并开始盘点' : '创建草稿',
        },
        submitButtonProps: { disabled: pending },
      }}
      modalProps={{
        destroyOnHidden: true,
        centered: true,
        styles: {
          body: { maxHeight: 'calc(100dvh - 176px)', overflowY: 'auto' },
        },
        afterOpenChange: (shown) => {
          if (shown && focusImport && initialWarehouseId)
            scopeRef.current?.focus();
        },
      }}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) {
          form.resetFields();
          setHasImported(false);
          setPending(false);
        }
      }}
      onFinish={async (values) => {
        if (pending) return false;
        const source: StockCountLineFormValue[] =
          form.getFieldValue('lines') ?? [];
        if (
          (hasImported || focusImport || initialLines != null) &&
          source.length === 0
        ) {
          message.warning('请先导入或添加盘点明细。整仓盘点请从新增进入');
          return false;
        }
        const payload = capabilities.buildCreatePayload(
          { ...values, lines: source },
          capabilities.lineCustomFieldSchema,
        );
        const importJobIds = countImportJobIds(source);
        if (importJobIds) payload.importJobIds = importJobIds;
        const current = earliestActual(source);
        if (current.filled.length) {
          if (!current.time) throw new Error('请核对现场开始盘点时间');
          payload.startAndSave = true;
          payload.countedAt = current.time;
        }
        if (imports) payload.clientRequestId = requestKey(payload);
        const detail = await capabilities.createStockCount(payload);
        onCreated(detail);
        capabilities.notifySuccess(labels.createdSuccess);
        return true;
      }}
    >
      <Row gutter={16}>
        <Col xs={24} md={12}>
          <ConfigProvider componentDisabled={hasImportedRows}>
            {capabilities.renderWarehouseField({
              name: 'warehouseId',
              label: labels.warehouse,
              requiredMessage: labels.warehouseRequired,
            })}
          </ConfigProvider>
        </Col>
        <Col xs={24} md={12}>
          <ConfigProvider componentDisabled={hasImportedRows}>
            {capabilities.renderLocationField({
              name: 'locationId',
              textName: 'storageLocation',
              label: labels.location,
              warehouseId,
            })}
          </ConfigProvider>
        </Col>
        <Col xs={24} md={12}>
          <ProFormSelect
            name="countMode"
            label={labels.countMode}
            options={[...capabilities.countModeOptions]}
            disabled={hasImportedRows}
            rules={[{ required: true, message: labels.countModeRequired }]}
          />
        </Col>
        <Col xs={24} md={12}>
          <ProFormDatePicker name="countDate" label={labels.countDate} />
        </Col>
      </Row>
      <ProFormTextArea
        name="remarks"
        label={labels.remarks}
        fieldProps={{ rows: 1 }}
      />
      <Typography.Paragraph role="status">
        {lines.length
          ? `盘点 ${lines.length} 行，已录 ${filled.length} 行，待盘 ${
              lines.length - filled.length
            } 行`
          : focusImport
            ? '选择仓库后导入盘点明细'
            : '不添加明细时，按所选仓库或仓位的现有库存生成盘点范围'}
        {filled.length
          ? `。开始时间 ${time}，创建后暂存实盘数，审核前不调整库存`
          : null}
      </Typography.Paragraph>
      <StockCountLineFormList
        form={form}
        warehouseId={warehouseId}
        showLocationControl={
          !!warehouseId && (capabilities.showLocationControl ?? true)
        }
        lineCustomFieldSchema={capabilities.lineCustomFieldSchema}
        titlePrefix={labels.manualLinesTitle}
        capabilities={capabilities.lineFormCapabilities}
        importArea={
          open &&
          imports && (
            <div tabIndex={-1} ref={scopeRef}>
              <StockCountScopeImport
                key={scopeKey}
                form={form}
                imports={imports}
                warehouseId={warehouseId}
                locationId={locationId}
                countMode={countMode}
                onPending={setPending}
                onOpenOrder={onOpenOrder}
                onAdded={() => setHasImported(true)}
              />
            </div>
          )
        }
      />
    </DocumentModalForm>
  );
}
