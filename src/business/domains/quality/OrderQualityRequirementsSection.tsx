import { PlusOutlined } from '@ant-design/icons';
import type { FormInstance, UploadFile } from 'antd';
import {
  Button,
  Collapse,
  Form,
  Space,
  Tag,
  Typography,
  Upload,
} from 'antd';
import type { RcFile } from 'antd/es/upload/interface';
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  QualityTemplateItemsEditor,
  type QualityTemplateItemsEditorProps,
} from './QualityTemplateItemsEditor';
import type { OrderQualityRequirementItem } from './order-quality-requirements-types';

export type OrderInspectionType = 'iqc' | 'oqc';

export interface OrderQualityTemplatePreview {
  name?: string;
  items?: Array<{
    code?: string | null;
    name?: string | null;
    standard?: string | null;
  }>;
}

export interface OrderQualityRequirementsCapabilities {
  /** Keep this callback stable to avoid refreshing the preview on unrelated edits. */
  requestTemplate: (context: {
    type: OrderInspectionType;
    materialId: string;
    partyId: string;
  }) => Promise<OrderQualityTemplatePreview | null | undefined>;
  uploadReferencePhoto: (file: File) => Promise<string>;
  renderSpecTypeField: QualityTemplateItemsEditorProps['renderSpecTypeField'];
  notifyError: (message: string) => void;
  notifyWarning: (message: string) => void;
}

export interface OrderQualityRequirementsEditableLine {
  id: string;
  label: string;
  materialId?: string;
  /** The host determines whether this material can receive new requirements. */
  canEditRequirements: boolean;
  qualityRequirementItems?: OrderQualityRequirementItem[] | null;
}

export interface OrderQualityRequirementUpdate {
  lineId: string;
  materialId?: string;
  requirements: OrderQualityRequirementItem[];
}

export interface OrderQualityRequirementsSectionProps {
  lines: OrderQualityRequirementsEditableLine[];
  onChange: (updates: OrderQualityRequirementUpdate[]) => void;
  type: OrderInspectionType;
  partyId?: string;
  capabilities: OrderQualityRequirementsCapabilities;
}

export interface OrderQualityRequirementsSectionHandle {
  validate: () => Promise<boolean>;
}

type OrderRequirementFormItem = OrderQualityRequirementItem & {
  referencePhotoFiles?: UploadFile[];
};

function createOrderQualityRequirementId(): string {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID();

  // Non-secure HTTP contexts still provide getRandomValues.
  const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function toUploadFiles(urls?: string[] | null): UploadFile[] {
  return (urls ?? []).map((url, index) => ({
    uid: `${url}-${index}`,
    name: `合格参考图${index + 1}`,
    status: 'done',
    url,
  }));
}

function toFormItems(
  requirements: OrderQualityRequirementItem[],
): OrderRequirementFormItem[] {
  return requirements.map((item) => ({
    ...item,
    isRequired: true,
    spcEnabled: false,
    referencePhotoFiles: toUploadFiles(item.referencePhotoUrls),
  }));
}

function normalizeFormItems(
  values?: OrderRequirementFormItem[],
): OrderQualityRequirementItem[] {
  const seenIds = new Set<string>();
  return (values ?? []).map((item) => {
    const id =
      item.id && !seenIds.has(item.id)
        ? item.id
        : createOrderQualityRequirementId();
    seenIds.add(id);
    return {
      id,
      name: item.name,
      resultType: item.resultType,
      specType: item.specType,
      standard: item.standard,
      upperLimit: item.upperLimit,
      lowerLimit: item.lowerLimit,
      unit: item.unit,
      options: item.options,
      acceptedValues: item.acceptedValues,
      photoRequired: item.photoRequired ?? false,
      // Numeric inspections are measured manually and cannot have reference
      // photos. The shared editor hides the photo field for numeric items, so
      // discard any stale value before it reaches the order payload.
      referencePhotoUrls:
        item.resultType === 'numeric' ? [] : (item.referencePhotoUrls ?? []),
      requiredMeasurementCount: item.requiredMeasurementCount ?? 1,
    };
  });
}

function OrderQualityRequirementsLine({
  line,
  type,
  partyId,
  capabilities,
  onChange,
  registerForm,
  registerUpload,
}: {
  line: OrderQualityRequirementsEditableLine;
  type: OrderInspectionType;
  partyId?: string;
  capabilities: OrderQualityRequirementsCapabilities;
  onChange: (requirements: OrderQualityRequirementItem[]) => void;
  registerForm: (key: string, form?: FormInstance) => void;
  registerUpload: (task: Promise<void>) => void;
}) {
  const [form] = Form.useForm();
  const pendingPhotoUploads = useRef(new Map<string, number>());
  const [templateState, setTemplateState] = useState<
    | { status: 'loading' }
    | { status: 'incomplete' }
    | { status: 'unmatched' }
    | { status: 'error' }
    | { status: 'matched'; template: OrderQualityTemplatePreview }
  >({ status: 'loading' });
  const { canEditRequirements, id, materialId, qualityRequirementItems } = line;
  const { requestTemplate } = capabilities;
  const requirementValues = useMemo(
    () => toFormItems(qualityRequirementItems ?? []),
    [qualityRequirementItems],
  );

  useEffect(() => {
    if (!canEditRequirements) return;
    const currentValues = normalizeFormItems(
      form.getFieldValue('items') as OrderRequirementFormItem[] | undefined,
    );
    const incomingValues = normalizeFormItems(requirementValues);
    if (JSON.stringify(currentValues) !== JSON.stringify(incomingValues)) {
      form.setFieldsValue({ items: requirementValues });
    }
    registerForm(id, form);
    return () => registerForm(id);
  }, [canEditRequirements, form, id, registerForm, requirementValues]);

  useEffect(() => {
    let active = true;
    if (!materialId || !partyId) {
      setTemplateState({ status: 'incomplete' });
      return () => {
        active = false;
      };
    }
    setTemplateState({ status: 'loading' });
    void requestTemplate({ type, materialId, partyId })
      .then((template) => {
        if (!active) return;
        setTemplateState(
          template ? { status: 'matched', template } : { status: 'unmatched' },
        );
      })
      .catch(() => {
        if (active) setTemplateState({ status: 'error' });
      });
    return () => {
      active = false;
    };
  }, [materialId, partyId, requestTemplate, type]);

  const publishValues = (values: { items?: OrderRequirementFormItem[] }) => {
    onChange(normalizeFormItems(values.items));
  };

  const uploadReferencePhoto = (itemIndex: number, file: RcFile) => {
    const values = (form.getFieldValue('items') ??
      []) as OrderRequirementFormItem[];
    const requirementId = values[itemIndex]?.id;
    if (!requirementId) {
      capabilities.notifyError('检验项尚未保存到表单，请重试上传');
      return Upload.LIST_IGNORE;
    }
    const currentCount = values[itemIndex]?.referencePhotoUrls?.length ?? 0;
    const pendingCount = pendingPhotoUploads.current.get(requirementId) ?? 0;
    if (currentCount + pendingCount >= 5) {
      capabilities.notifyWarning('每个检验项最多上传 5 张合格参考照片');
      return Upload.LIST_IGNORE;
    }
    pendingPhotoUploads.current.set(requirementId, pendingCount + 1);
    const task = (async () => {
      try {
        const url = await capabilities.uploadReferencePhoto(file);
        if (!url) throw new Error('没有获取到图片地址');
        const currentItems = (form.getFieldValue('items') ??
          []) as OrderRequirementFormItem[];
        const targetIndex = currentItems.findIndex(
          (item) => item.id === requirementId,
        );
        const current = currentItems[targetIndex];
        if (!current || current.resultType === 'numeric') return;
        const urls = [...new Set([...(current.referencePhotoUrls ?? []), url])];
        const files = [
          ...(current.referencePhotoFiles ?? []),
          { uid: file.uid, name: file.name, status: 'done' as const, url },
        ];
        form.setFieldValue(['items', targetIndex, 'referencePhotoUrls'], urls);
        form.setFieldValue(
          ['items', targetIndex, 'referencePhotoFiles'],
          files,
        );
        publishValues({ items: form.getFieldValue('items') });
      } catch (error) {
        capabilities.notifyError(
          error instanceof Error
            ? error.message
            : '合格参考照片上传失败，请重试',
        );
      } finally {
        const remaining =
          (pendingPhotoUploads.current.get(requirementId) ?? 1) - 1;
        if (remaining > 0)
          pendingPhotoUploads.current.set(requirementId, remaining);
        else pendingPhotoUploads.current.delete(requirementId);
      }
    })();
    registerUpload(task);
    return Upload.LIST_IGNORE;
  };

  const clearRequirements = () => {
    if (canEditRequirements) form.setFieldValue('items', []);
    onChange([]);
  };

  const itemEditor = (
    <div>
      <Form
        form={form}
        component={false}
        layout="vertical"
        initialValues={{ items: requirementValues }}
        onValuesChange={(_, values) => {
          const items = (
            (values.items ?? []) as OrderRequirementFormItem[]
          ).map((current, index) => {
            if (current.resultType !== 'numeric') return current;
            if (current.referencePhotoUrls?.length) {
              form.setFieldValue(['items', index, 'referencePhotoUrls'], []);
            }
            if (current.referencePhotoFiles?.length) {
              form.setFieldValue(['items', index, 'referencePhotoFiles'], []);
            }
            return {
              ...current,
              referencePhotoUrls: [],
              referencePhotoFiles: [],
            };
          });
          publishValues({ items });
        }}
      >
        <QualityTemplateItemsEditor
          requiredItemMode="always_required"
          showSpcControl={false}
          emptyItem={{
            id: createOrderQualityRequirementId(),
            name: '',
            resultType: 'judgement',
            specType: 'appearance',
            standard: '',
            isRequired: true,
            photoRequired: false,
            requiredMeasurementCount: 1,
            spcEnabled: false,
          }}
          renderSpecTypeField={capabilities.renderSpecTypeField}
          renderItemExtraFields={({ itemIndex }) => (
            <Form.Item noStyle shouldUpdate>
              {({ getFieldValue }) =>
                getFieldValue(['items', itemIndex, 'resultType']) ===
                'numeric' ? null : (
                  <Form.Item
                    name={[itemIndex, 'referencePhotoFiles']}
                    label="合格参考照片（选填，最多 5 张）"
                    valuePropName="fileList"
                    getValueFromEvent={(event: { fileList?: UploadFile[] }) =>
                      event?.fileList ?? []
                    }
                  >
                    <Upload
                      accept="image/*"
                      listType="picture-card"
                      multiple
                      maxCount={5}
                      beforeUpload={(file) =>
                        uploadReferencePhoto(itemIndex, file)
                      }
                      onChange={({ fileList }) => {
                        const urls = fileList
                          .map((file) => file.url)
                          .filter((url): url is string => Boolean(url));
                        form.setFieldValue(
                          ['items', itemIndex, 'referencePhotoUrls'],
                          urls,
                        );
                        publishValues({ items: form.getFieldValue('items') });
                      }}
                    >
                      <span>
                        <PlusOutlined />
                        <div style={{ marginTop: 8 }}>添加照片</div>
                      </span>
                    </Upload>
                  </Form.Item>
                )
              }
            </Form.Item>
          )}
        />
      </Form>
    </div>
  );

  const templatePreview = (() => {
    if (templateState.status === 'incomplete') {
      return (
        <Typography.Text type="secondary">
          选择物料并选择{type === 'iqc' ? '供应商' : '客户'}
          后，显示当前匹配的通用模板。
        </Typography.Text>
      );
    }
    if (templateState.status === 'loading') {
      return (
        <Typography.Text type="secondary">
          正在读取当前匹配模板…
        </Typography.Text>
      );
    }
    if (templateState.status === 'error') {
      return (
        <Typography.Text type="secondary">
          当前模板匹配信息暂不可用，订单保存时仍会由系统校验；已填写内容会保留。
        </Typography.Text>
      );
    }
    if (templateState.status === 'unmatched') {
      return (
        <Typography.Text type="warning">
          当前没有匹配的 {type.toUpperCase()} 模板
        </Typography.Text>
      );
    }
    const { template } = templateState;
    return (
      <div>
        <Space wrap>
          <Typography.Text strong>
            {template?.name ?? '已匹配质检模板'}
          </Typography.Text>
          <Tag color="processing">
            通用项目 {(template?.items ?? []).length} 项
          </Tag>
        </Space>
        {(template?.items ?? []).length > 0 ? (
          <div style={{ marginTop: 8, display: 'grid', gap: 4 }}>
            {(template?.items ?? []).map((templateItem) => (
              <Typography.Text
                key={`${templateItem.code ?? ''}:${templateItem.name ?? ''}:${templateItem.standard ?? ''}`}
                type="secondary"
              >
                {templateItem.name}：{templateItem.standard}
              </Typography.Text>
            ))}
          </div>
        ) : null}
      </div>
    );
  })();

  return (
    <div style={{ padding: 16, display: 'grid', gap: 12 }}>
      <div>
        <Typography.Text strong>当前通用质检模板</Typography.Text>
        <div style={{ marginTop: 8 }}>{templatePreview}</div>
      </div>
      <div>
        <Typography.Text strong>本订单补充要求</Typography.Text>
        <Typography.Text
          type="secondary"
          style={{ display: 'block', marginTop: 4 }}
        >
          只填写通用模板未覆盖的内容；每项都作为必检项目。参考照片用于对照，现场照片在质检时另行采集。
        </Typography.Text>
        {requirementValues.length > 0 ? (
          <Button type="link" size="small" onClick={clearRequirements}>
            清空本行要求
          </Button>
        ) : null}
      </div>
      {canEditRequirements ? (
        itemEditor
      ) : (
        <Typography.Text type="secondary">
          该物料当前采购类型不支持来料检验，不能新增 IQC 专属要求。
          {requirementValues.length > 0 ? (
            <>
              {' '}
              如这些旧要求已不适用，请
              <Button type="link" size="small" onClick={clearRequirements}>
                清空本行要求
              </Button>
              后再保存。
            </>
          ) : null}
        </Typography.Text>
      )}
    </div>
  );
}

/**
 * @sunxu-layer business
 * @sunxu-domain quality
 * @sunxu-reason 统一维护订单行的质检模板、补充要求与参考照片，并将编辑结果回写宿主订单明细。
 */
export const OrderQualityRequirementsSection = forwardRef<
  OrderQualityRequirementsSectionHandle,
  OrderQualityRequirementsSectionProps
>(function OrderQualityRequirementsSection(
  { lines, onChange, type, partyId, capabilities },
  ref,
) {
  const headingId = useId();
  const forms = useRef(new Map<string, FormInstance>());
  const uploadTasks = useRef(new Set<Promise<void>>());
  const registerUpload = useCallback((task: Promise<void>) => {
    uploadTasks.current.add(task);
    void task.finally(() => uploadTasks.current.delete(task));
  }, []);
  const registerFormStable = useCallback((key: string, form?: FormInstance) => {
    if (form) forms.current.set(key, form);
    else forms.current.delete(key);
  }, []);

  useEffect(() => {
    const seenIds = new Set<string>();
    const updates: OrderQualityRequirementUpdate[] = [];
    for (const line of lines) {
      const requirements = line.qualityRequirementItems ?? [];
      const nextRequirements = requirements.map((requirement) => {
        if (requirement.id && !seenIds.has(requirement.id)) {
          seenIds.add(requirement.id);
          return requirement;
        }
        const id = createOrderQualityRequirementId();
        seenIds.add(id);
        return { ...requirement, id };
      });
      if (
        nextRequirements.some(
          (requirement, index) => requirement !== requirements[index],
        )
      ) {
        updates.push({
          lineId: line.id,
          materialId: line.materialId,
          requirements: nextRequirements,
        });
      }
    }
    if (updates.length) onChange(updates);
  }, [lines, onChange]);

  useImperativeHandle(ref, () => ({
    validate: async () => {
      await Promise.all([...uploadTasks.current]);
      let valid = true;
      for (const form of forms.current.values()) {
        const values = form.getFieldValue('items') as
          | OrderRequirementFormItem[]
          | undefined;
        if (!values?.length) continue;
        try {
          await form.validateFields();
        } catch {
          valid = false;
        }
      }
      return valid;
    },
  }));

  const collapseItems = lines.filter((line) => Boolean(line.materialId));

  return (
    <section aria-labelledby={headingId} style={{ marginTop: 16 }}>
      <Typography.Title id={headingId} level={5} style={{ marginBlockEnd: 8 }}>
        订单专属质检要求
      </Typography.Title>
      <Typography.Text
        type="secondary"
        style={{ display: 'block', marginBottom: 12 }}
      >
        要求按订单明细维护。先查看已匹配的通用模板，再补充本订单特有标准。
      </Typography.Text>
      {collapseItems.length === 0 ? (
        <Typography.Text type="secondary">
          添加物料明细后，可维护对应的专属要求。
        </Typography.Text>
      ) : (
        <Collapse
          items={collapseItems.map((line) => {
            const requirementCount = line.qualityRequirementItems?.length ?? 0;
            return {
              key: line.id,
              label: (
                <Space wrap>
                  <span>{line.label}</span>
                  <Tag>{requirementCount} 项补充要求</Tag>
                </Space>
              ),
              children: (
                <OrderQualityRequirementsLine
                  line={line}
                  type={type}
                  partyId={partyId}
                  capabilities={capabilities}
                  registerForm={registerFormStable}
                  registerUpload={registerUpload}
                  onChange={(requirements) =>
                    onChange([
                      {
                        lineId: line.id,
                        materialId: line.materialId,
                        requirements,
                      },
                    ])
                  }
                />
              ),
            };
          })}
        />
      )}
    </section>
  );
});
