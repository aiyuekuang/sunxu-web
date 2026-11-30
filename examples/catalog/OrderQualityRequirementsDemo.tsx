import { useRef, useState } from 'react';
import { App, Button, Form, SectionCard, Select } from '../../src';
import {
  type OrderQualityRequirementsCapabilities,
  type OrderQualityRequirementsEditableLine,
  OrderQualityRequirementsReadOnly,
  OrderQualityRequirementsSection,
  type OrderQualityRequirementsSectionHandle,
} from '../../src/business/domains/quality';

const initialLines: OrderQualityRequirementsEditableLine[] = [
  {
    id: 'line-1',
    label: '第 1 行 · 不锈钢轴',
    materialId: 'shaft',
    canEditRequirements: true,
    qualityRequirementItems: [
      {
        id: 'requirement-1',
        name: '轴端表面',
        resultType: 'judgement',
        specType: 'appearance',
        standard: '按外观样板检查，不得有毛刺。',
        photoRequired: true,
      },
    ],
  },
  {
    id: 'line-2',
    label: '第 2 行 · 内制衬套',
    materialId: 'bushing',
    canEditRequirements: false,
  },
];

const requestTemplate: OrderQualityRequirementsCapabilities['requestTemplate'] =
  async ({ materialId }) =>
    materialId === 'shaft'
      ? {
          name: '不锈钢轴通用模板',
          items: [{ code: 'diameter', name: '轴径', standard: '15 ± 0.05 mm' }],
        }
      : null;

const uploadReferencePhoto: OrderQualityRequirementsCapabilities['uploadReferencePhoto'] =
  (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });

export function OrderQualityRequirementsDemo() {
  const { message } = App.useApp();
  const [lines, setLines] = useState(initialLines);
  const editor = useRef<OrderQualityRequirementsSectionHandle>(null);

  return (
    <SectionCard title="采购订单质检要求">
      <OrderQualityRequirementsSection
        ref={editor}
        lines={lines}
        type="iqc"
        partyId="demo-supplier"
        onChange={(updates) => {
          setLines((current) =>
            current.map((line) => {
              const update = updates.find((entry) => entry.lineId === line.id);
              return update
                ? { ...line, qualityRequirementItems: update.requirements }
                : line;
            }),
          );
        }}
        capabilities={{
          requestTemplate,
          uploadReferencePhoto,
          renderSpecTypeField: ({ name, label, rules }) => (
            <Form.Item name={name} label={label} rules={rules}>
              <Select
                options={[
                  { label: '外观', value: 'appearance' },
                  { label: '尺寸', value: 'dimension' },
                ]}
              />
            </Form.Item>
          ),
          notifyError: (content) => void message.error(content),
          notifyWarning: (content) => void message.warning(content),
        }}
      />
      <Button
        style={{ marginBlock: 12 }}
        onClick={async () => {
          if (await editor.current?.validate()) {
            void message.success('质检要求已通过校验');
          }
        }}
      >
        校验质检要求
      </Button>
      <OrderQualityRequirementsReadOnly lines={lines} />
    </SectionCard>
  );
}
