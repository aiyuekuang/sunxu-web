import { Alert, Button, Form, Spin } from 'antd';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCustomFieldFormCapabilities } from '../../providers/BusinessUiProvider';
import type {
  CustomFieldFormSectionProps,
  CustomFieldSchema,
} from './custom-field-form-types';
import {
  DocumentCustomFieldInput,
  getDocumentCustomFormFields,
  getDocumentCustomInputFields,
} from './DocumentCustomFieldInput';

/**
 * @sunxu-layer business
 * @sunxu-domain documents
 * @sunxu-reason Preserves host custom-field schema rendering and request lifecycle while schema/value services remain host injected.
 */
export function CustomFieldFormSection({
  objectType,
  objectId,
  onRuntimeChange,
}: CustomFieldFormSectionProps) {
  const form = Form.useFormInstance();
  const capabilities = useCustomFieldFormCapabilities();
  const [loading, setLoading] = useState(false);
  const [schema, setSchema] = useState<CustomFieldSchema | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setLoadError(null);
    onRuntimeChange?.(null);
    if (!capabilities) {
      setSchema(null);
      setLoadError('自定义字段服务未配置');
      setLoading(false);
      return;
    }
    try {
      const [nextSchema, nextValues] = await Promise.all([
        capabilities.requestFormSchema({ objectType }),
        objectId
          ? capabilities.requestValueDetail({ objectType, objectId })
          : Promise.resolve(null),
      ]);
      if (requestId !== requestIdRef.current) return;
      const currentValues = nextValues?.customValues ?? {};
      const inputFields = getDocumentCustomInputFields(nextSchema ?? null);
      const formFields = getDocumentCustomFormFields(nextSchema ?? null);
      setSchema(nextSchema ?? null);
      if (objectId) form.setFieldsValue({ customValues: currentValues });
      onRuntimeChange?.({
        schemaVersion: nextSchema?.schemaVersion ?? 0,
        inputKeys: inputFields.map((field) => field.fieldKey),
        formFieldKeys: formFields.map((field) => field.fieldKey),
        currentValues,
      });
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      setSchema(null);
      setLoadError(
        capabilities.getErrorMessage(error, '自定义字段加载失败'),
      );
      onRuntimeChange?.(null);
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [capabilities, form, objectId, objectType, onRuntimeChange]);

  useEffect(() => {
    void load();
    return () => {
      requestIdRef.current += 1;
      onRuntimeChange?.(null);
    };
  }, [load, onRuntimeChange]);

  const formFields = useMemo(() => getDocumentCustomFormFields(schema), [schema]);
  if (loading) return <Spin size="small" />;
  if (loadError) {
    return (
      <Alert
        type="error"
        showIcon
        message={loadError}
        action={
          <Button size="small" onClick={() => void load()}>
            重新加载
          </Button>
        }
      />
    );
  }
  if (formFields.length === 0) return null;

  return (
    <>
      {formFields.map((field) => (
        <DocumentCustomFieldInput
          key={field.fieldKey}
          field={field}
          mode={objectId ? 'update' : 'create'}
        />
      ))}
    </>
  );
}
