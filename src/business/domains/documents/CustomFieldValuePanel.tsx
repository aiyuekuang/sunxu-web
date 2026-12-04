import { WarningOutlined } from '@ant-design/icons';
import { DrawerForm, ProDescriptions } from '@ant-design/pro-components';
import {
  Alert,
  App,
  Button,
  Empty,
  Spin,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCustomFieldFormCapabilities } from '../../providers/BusinessUiProvider';
import { formatCustomFieldDisplay } from '../../utils/materialSelectorCustomField';
import type {
  CustomFieldDefinition,
  CustomFieldSchema,
  CustomFieldValueDetail,
} from './custom-field-form-types';
import {
  DocumentCustomFieldInput,
  getDocumentCustomFormFields,
  isDocumentCustomFieldVisible,
} from './DocumentCustomFieldInput';
import './CustomFieldValuePanel.css';

export interface CustomFieldValuePanelProps {
  objectType: string;
  objectId?: string;
  editable?: boolean;
  title?: ReactNode;
  emptyExtra?: ReactNode;
  /** Whether to show the empty state when no detail fields exist. */
  showEmpty?: boolean;
  onDisplayStateChange?: (state: {
    loading: boolean;
    hasFields: boolean;
    hasError: boolean;
  }) => void;
}

const CALC_ERROR_TEXT = '计算异常';

function formatValue(
  value: unknown,
  field: CustomFieldDefinition,
): ReactNode {
  if (value === undefined || value === null || value === '') return '-';
  if (field.dataType === 'boolean') {
    return value === true ? <Tag color="success">是</Tag> : <Tag>否</Tag>;
  }
  const display = formatCustomFieldDisplay(value, field);
  return display === '' ? '-' : display;
}

function getCustomFieldValue(
  detail: CustomFieldValueDetail | null,
  field: CustomFieldDefinition,
) {
  return field.fieldKind === 'formula'
    ? detail?.customComputedValues?.[field.fieldKey]
    : detail?.customValues?.[field.fieldKey];
}

/**
 * @sunxu-layer business
 * @sunxu-domain documents
 * @sunxu-reason Preserves host custom-field detail display, formula errors, edit drawer, required rules, and value preservation while schema/value APIs stay host injected.
 * Custom-field detail and edit panel.
 */
export function CustomFieldValuePanel({
  objectType,
  objectId,
  editable = true,
  title,
  emptyExtra,
  showEmpty = true,
  onDisplayStateChange,
}: CustomFieldValuePanelProps) {
  const { message } = App.useApp();
  const capabilities = useCustomFieldFormCapabilities();
  const [loading, setLoading] = useState(Boolean(objectId));
  const [schema, setSchema] = useState<CustomFieldSchema | null>(null);
  const [values, setValues] = useState<CustomFieldValueDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    if (!objectId) {
      setSchema(null);
      setValues(null);
      setLoadError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    if (!capabilities) {
      setSchema(null);
      setValues(null);
      setLoadError('自定义字段服务未配置');
      setLoading(false);
      return;
    }
    try {
      const [nextSchema, nextValues] = await Promise.all([
        capabilities.requestFormSchema({ objectType }),
        capabilities.requestValueDetail({ objectType, objectId }),
      ]);
      if (requestId !== requestIdRef.current) return;
      setSchema(nextSchema ?? null);
      setValues(nextValues ?? null);
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      setSchema(null);
      setValues(null);
      setLoadError(
        capabilities.getErrorMessage(error, '自定义字段加载失败'),
      );
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [capabilities, objectId, objectType]);

  useEffect(() => {
    void load();
    return () => {
      requestIdRef.current += 1;
    };
  }, [load]);

  const detailFields = useMemo(
    () =>
      (schema?.fields ?? []).filter((field) =>
        isDocumentCustomFieldVisible(field, 'showInDetail'),
      ),
    [schema?.fields],
  );
  const formFields = useMemo(() => getDocumentCustomFormFields(schema), [schema]);

  useEffect(() => {
    onDisplayStateChange?.({
      loading,
      hasFields: detailFields.length > 0,
      hasError: Boolean(loadError),
    });
  }, [detailFields.length, loadError, loading, onDisplayStateChange]);

  if (!objectId) return null;
  if (!loading && !loadError && detailFields.length === 0 && !showEmpty) {
    return null;
  }

  const canEditValues =
    editable && formFields.length > 0 && Boolean(capabilities?.saveValues);
  const editButton = canEditValues ? (
    <Button type="link" onClick={() => setDrawerOpen(true)}>
      编辑
    </Button>
  ) : null;
  const emptyDescription =
    schema && (schema.fields ?? []).length > 0
      ? '暂无可展示字段'
      : '暂无自定义字段';
  const showStandaloneHeader =
    Boolean(title) || (detailFields.length === 0 && Boolean(editButton));

  return (
    <Spin spinning={loading}>
      <div className="sxw-custom-field-panel">
        {showStandaloneHeader ? (
          <div className="sxw-custom-field-panel-header">
            {title ? <Typography.Text strong>{title}</Typography.Text> : <span />}
            {editButton}
          </div>
        ) : null}

        {loadError ? (
          <Alert type="error" showIcon message={loadError} />
        ) : detailFields.length === 0 ? (
          <div className="sxw-custom-field-panel-empty">
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyDescription}>
              {emptyExtra}
            </Empty>
          </div>
        ) : (
          <ProDescriptions<Record<string, unknown>>
            column={2}
            dataSource={{}}
            extra={!showStandaloneHeader ? editButton : null}
            style={{ marginBlock: 0 }}
            columns={detailFields.map((field) => ({
              key: field.fieldKey,
              title: field.label,
              render: () => {
                const error = values?.customComputedErrors?.[field.fieldKey];
                return error !== undefined && error !== null && error !== '' ? (
                  <Tooltip title={String(error)}>
                    <Typography.Text
                      type="warning"
                      title={String(error)}
                      aria-label={`${CALC_ERROR_TEXT}：${String(error)}`}
                      style={{ cursor: 'help' }}
                    >
                      <WarningOutlined /> {CALC_ERROR_TEXT}
                    </Typography.Text>
                  </Tooltip>
                ) : (
                  formatValue(getCustomFieldValue(values, field), field)
                );
              },
            }))}
          />
        )}
      </div>

      <DrawerForm<{ customValues: Record<string, unknown> }>
        title={title ?? '自定义字段'}
        width="min(520px, calc(100vw - 24px))"
        open={drawerOpen}
        initialValues={{ customValues: values?.customValues ?? {} }}
        drawerProps={{
          destroyOnHidden: true,
          onClose: () => setDrawerOpen(false),
        }}
        submitter={{ searchConfig: { submitText: '保存' } }}
        onFinish={async (formValues) => {
          if (!schema || !objectId || !capabilities?.saveValues) return false;
          const inputKeys = new Set(
            (schema.fields ?? [])
              .filter((field) => field.fieldKind === 'input')
              .map((field) => field.fieldKey),
          );
          const preservedValues = Object.fromEntries(
            Object.entries(values?.customValues ?? {}).filter(([key]) =>
              inputKeys.has(key),
            ),
          );
          await capabilities.saveValues({
            objectType,
            objectId,
            customFieldSchemaVersion: schema.schemaVersion,
            customValues: {
              ...preservedValues,
              ...(formValues.customValues ?? {}),
            },
          });
          message.success('保存成功');
          setDrawerOpen(false);
          await load();
          return true;
        }}
        request={async () => ({ customValues: values?.customValues ?? {} })}
        readonly={!editable}
      >
        {formFields.map((field) => (
          <DocumentCustomFieldInput key={field.fieldKey} field={field} mode="update" />
        ))}
      </DrawerForm>
    </Spin>
  );
}

export default CustomFieldValuePanel;
