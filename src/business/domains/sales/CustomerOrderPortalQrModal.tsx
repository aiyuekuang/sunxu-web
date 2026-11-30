import { QrcodeOutlined, ReloadOutlined } from '@ant-design/icons';
import {
  Alert,
  Button,
  Checkbox,
  Divider,
  Form,
  InputNumber,
  Modal,
  Popconfirm,
  Space,
  Spin,
  Typography,
  theme,
} from 'antd';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type {
  CustomerOrderPortalConfig,
  CustomerOrderPortalConfigFormValues,
  CustomerOrderPortalQrModalProps,
  CustomerOrderPortalQrToken,
} from './customer-order-portal-qr-modal-types';

function toConfigFormValues(
  config: CustomerOrderPortalConfig,
  defaults: CustomerOrderPortalConfigFormValues,
): CustomerOrderPortalConfigFormValues {
  return {
    shippedVisibleDays:
      config.shippedVisibleDays ?? defaults.shippedVisibleDays,
    maxVisibleOrders: config.maxVisibleOrders ?? defaults.maxVisibleOrders,
    visibleFields:
      config.visibleFields?.length
        ? [...config.visibleFields]
        : [...defaults.visibleFields],
  };
}

/**
 * @sunxu-layer business
 * @sunxu-domain sales
 * @sunxu-reason Preserves the customer portal QR, global display configuration, and inventory visibility workflow while requests, permissions, URL policy, QR rendering, and messages remain host-owned.
 */
export function CustomerOrderPortalQrModal({
  open,
  customer,
  onOpenChange,
  capabilities,
}: CustomerOrderPortalQrModalProps) {
  return (
    <Modal
      title={capabilities.labels.title}
      open={open}
      onCancel={() => onOpenChange(false)}
      footer={null}
      destroyOnHidden
    >
      {open && customer?.id ? (
        <CustomerPortalContent
          key={`${customer.id}:${capabilities.permissions.canViewConfig}`}
          customer={customer}
          capabilities={capabilities}
        />
      ) : null}
    </Modal>
  );
}

function CustomerPortalContent({
  customer,
  capabilities,
}: {
  customer: NonNullable<CustomerOrderPortalQrModalProps['customer']>;
  capabilities: CustomerOrderPortalQrModalProps['capabilities'];
}) {
  const [form] = Form.useForm<CustomerOrderPortalConfigFormValues>();
  const { token } = theme.useToken();
  const [configSaving, setConfigSaving] = useState(false);
  const [inventorySaving, setInventorySaving] = useState(false);
  const [inventoryDraft, setInventoryDraft] = useState<boolean>();
  // Undefined is pending. Null is a request failure and permits retry.
  const [qr, setQr] = useState<CustomerOrderPortalQrToken | null>();
  const [config, setConfig] = useState<CustomerOrderPortalConfig | null>();
  const capabilitiesRef = useRef(capabilities);
  const sessionRef = useRef(0);
  const qrRequestSequence = useRef(0);
  const configRequestSequence = useRef(0);
  const customerId = customer.id;
  const { canViewConfig, canUpdateConfig, canManageInventoryVisibility } =
    capabilities.permissions;
  const qrUrl = qr
    ? capabilities.normalizePortalUrl(qr.url, capabilities.publicOrigin)
    : null;

  useLayoutEffect(() => {
    capabilitiesRef.current = capabilities;
  }, [capabilities]);

  useLayoutEffect(() => () => {
    sessionRef.current += 1;
    qrRequestSequence.current += 1;
    configRequestSequence.current += 1;
  }, []);

  const loadQr = useCallback(async (regenerate = false) => {
    const requestId = ++qrRequestSequence.current;
    const currentCapabilities = capabilitiesRef.current;
    setQr(undefined);
    try {
      const result = regenerate
        ? await currentCapabilities.regenerateQr(customerId)
        : await currentCapabilities.generateQr(customerId);
      if (requestId === qrRequestSequence.current) {
        setInventoryDraft(undefined);
        setQr(result);
        if (regenerate) {
          currentCapabilities.notifySuccess(currentCapabilities.messages.updateSuccess);
        }
      }
    } catch {
      if (requestId === qrRequestSequence.current) setQr(null);
    }
  }, [customerId]);

  const loadConfig = useCallback(async () => {
    const requestId = ++configRequestSequence.current;
    setConfig(undefined);
    try {
      const result = await capabilitiesRef.current.loadConfig();
      if (requestId === configRequestSequence.current) setConfig(result);
    } catch {
      if (requestId === configRequestSequence.current) setConfig(null);
    }
  }, []);

  useEffect(() => {
    void loadQr();
  }, [loadQr]);

  useEffect(() => {
    if (canViewConfig) void loadConfig();
  }, [canViewConfig, loadConfig]);

  const saveConfig = async () => {
    if (!config || !canUpdateConfig || configSaving) return;
    const session = sessionRef.current;
    setConfigSaving(true);
    try {
      const values = await form.validateFields().catch(() => undefined);
      const currentCapabilities = capabilitiesRef.current;
      if (
        !values || session !== sessionRef.current ||
        !currentCapabilities.permissions.canUpdateConfig
      ) return;
      const result = await currentCapabilities.updateConfig(values);
      if (session !== sessionRef.current) return;
      setConfig(result);
      form.setFieldsValue(
        toConfigFormValues(result, currentCapabilities.defaultConfigValues),
      );
      currentCapabilities.notifySuccess(currentCapabilities.messages.updateSuccess);
    } catch {
      if (session === sessionRef.current) {
        const currentCapabilities = capabilitiesRef.current;
        currentCapabilities.notifyError(currentCapabilities.messages.operationFailed);
      }
    } finally {
      if (session === sessionRef.current) setConfigSaving(false);
    }
  };

  const saveInventoryVisibility = async () => {
    if (!qr || !canManageInventoryVisibility || inventorySaving) return;
    const session = sessionRef.current;
    const qrRequest = qrRequestSequence.current;
    const currentCapabilities = capabilitiesRef.current;
    setInventorySaving(true);
    try {
      const result = await currentCapabilities.updateInventoryVisibility(
        customerId,
        inventoryDraft ?? qr.inventoryVisible,
      );
      if (session !== sessionRef.current || qrRequest !== qrRequestSequence.current) return;
      setInventoryDraft(undefined);
      setQr({ ...qr, inventoryVisible: result.inventoryVisible });
      currentCapabilities.notifySuccess(currentCapabilities.messages.updateSuccess);
    } catch {
      if (session === sessionRef.current) {
        currentCapabilities.notifyError(currentCapabilities.messages.operationFailed);
      }
    } finally {
      if (session === sessionRef.current) setInventorySaving(false);
    }
  };

  const { labels, constraints } = capabilities;
  const qrActionsDisabled = qr === undefined || inventorySaving || configSaving;

  return (
    <Space orientation="vertical" size={12} style={{ width: '100%' }}>
      <Typography.Text>
        {customer.name}
        {customer.customerCode ? `（${customer.customerCode}）` : ''}
      </Typography.Text>

      {qr === undefined ? (
        <div role="status" aria-label="正在加载二维码" style={{ padding: 40, textAlign: 'center' }}>
          <Spin />
        </div>
      ) : null}
      {qr === null ? (
        <Alert type="error" showIcon message={capabilities.messages.operationFailed} />
      ) : null}
      {qrUrl ? (
        <div
          style={{
            border: `1px solid ${token.colorBorderSecondary}`,
            borderRadius: token.borderRadiusLG,
            padding: 16,
            textAlign: 'center',
          }}
        >
          <div role="img" aria-label={labels.qrImageDescription}>
            {capabilities.renderQr(qrUrl, capabilities.qrRendererOptions)}
          </div>
          <Typography.Paragraph
            copyable={{ text: qrUrl }}
            style={{
              marginBlockEnd: 0,
              marginBlockStart: 8,
              overflowWrap: 'anywhere',
            }}
          >
            {qrUrl}
          </Typography.Paragraph>
        </div>
      ) : null}

      {qr ? (
        <>
          <Typography.Text type="secondary">{labels.privacyNotice}</Typography.Text>
          <Divider style={{ marginBlock: 4 }}>{labels.inventoryHeading}</Divider>
          <Checkbox
            checked={inventoryDraft ?? qr.inventoryVisible}
            disabled={!canManageInventoryVisibility || inventorySaving}
            onChange={(event) => setInventoryDraft(event.target.checked)}
          >
            {labels.inventoryPermission}
          </Checkbox>
          <Button
            loading={inventorySaving}
            disabled={!canManageInventoryVisibility}
            onClick={saveInventoryVisibility}
          >
            {labels.saveInventoryPermission}
          </Button>
        </>
      ) : null}

      {canViewConfig ? (
        <>
          <Divider style={{ marginBlock: 4 }}>{labels.configHeading}</Divider>
          {config === undefined ? (
            <div role="status" aria-label="正在加载门户配置"><Spin /></div>
          ) : null}
          {config === null ? (
            <Alert
              type="error"
              showIcon
              message={capabilities.messages.operationFailed}
              action={<Button size="small" onClick={loadConfig}>重试</Button>}
            />
          ) : null}
          {config ? (
            <Form
              form={form}
              layout="vertical"
              disabled={!canUpdateConfig || configSaving}
              initialValues={toConfigFormValues(config, capabilities.defaultConfigValues)}
            >
              <Form.Item
                name="shippedVisibleDays"
                label={labels.shippedVisibleDays}
                rules={[
                  { required: true, message: labels.shippedVisibleDaysRequired },
                ]}
              >
                <InputNumber
                  min={constraints.shippedVisibleDaysMin}
                  max={constraints.shippedVisibleDaysMax}
                  precision={constraints.shippedVisibleDaysPrecision}
                  addonAfter={labels.daysSuffix}
                  style={{ width: '100%' }}
                />
              </Form.Item>
              <Form.Item
                name="maxVisibleOrders"
                label={labels.maxVisibleOrders}
                rules={[
                  { required: true, message: labels.maxVisibleOrdersRequired },
                ]}
              >
                <InputNumber
                  min={constraints.maxVisibleOrdersMin}
                  max={constraints.maxVisibleOrdersMax}
                  precision={constraints.maxVisibleOrdersPrecision}
                  style={{ width: '100%' }}
                />
              </Form.Item>
              <Form.Item
                name="visibleFields"
                label={labels.visibleFields}
                rules={[
                  {
                    type: 'array',
                    min: constraints.minimumVisibleFields,
                    message: labels.visibleFieldsRequired,
                  },
                ]}
              >
                <Checkbox.Group options={[...capabilities.fieldOptions]} />
              </Form.Item>
              <Button
                htmlType="button"
                type="primary"
                loading={configSaving}
                disabled={!canUpdateConfig}
                onClick={saveConfig}
              >
                {labels.saveConfig}
              </Button>
            </Form>
          ) : null}
        </>
      ) : null}

      <Space wrap>
        <Button
          icon={<ReloadOutlined />}
          disabled={qrActionsDisabled}
          onClick={() => loadQr()}
        >
          {labels.refreshQr}
        </Button>
        {qr ? (
          <Popconfirm
            title={labels.regenerateWarning}
            okText={labels.confirmRegenerate}
            cancelText={labels.cancel}
            disabled={qrActionsDisabled}
            onConfirm={() => qrActionsDisabled ? undefined : loadQr(true)}
          >
            <Button icon={<QrcodeOutlined />} disabled={qrActionsDisabled}>
              {labels.regenerateQr}
            </Button>
          </Popconfirm>
        ) : null}
      </Space>
    </Space>
  );
}
