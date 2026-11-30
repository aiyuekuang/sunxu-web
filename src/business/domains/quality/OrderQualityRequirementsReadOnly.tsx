import { Collapse, Image, Space, Tag, Typography } from 'antd';
import { useId } from 'react';
import type { OrderQualityRequirementItem } from './order-quality-requirements-types';

export interface OrderQualityRequirementLine {
  id: string;
  label: string;
  qualityRequirementItems?: OrderQualityRequirementItem[] | null;
}

export interface OrderQualityRequirementsReadOnlyProps {
  lines: OrderQualityRequirementLine[];
}

const RESULT_TYPE_LABELS: Record<string, string> = {
  judgement: '判断',
  selection: '选择',
  numeric: '数值',
  text: '文本',
};

/**
 * @sunxu-layer business
 * @sunxu-domain quality
 * @sunxu-reason 呈现订单明细中配置的必检项目、判定标准和参考照片；订单行与质检数据由宿主提供。
 */
export function OrderQualityRequirementsReadOnly({
  lines,
}: OrderQualityRequirementsReadOnlyProps) {
  const headingId = useId();
  const linesWithRequirements = lines.filter(
    (line) => line.qualityRequirementItems?.length,
  );

  if (linesWithRequirements.length === 0) return null;

  return (
    <section aria-labelledby={headingId} style={{ marginTop: 16 }}>
      <Typography.Title id={headingId} level={5} style={{ marginBottom: 8 }}>
        订单专属质检要求
      </Typography.Title>
      <Collapse
        size="small"
        items={linesWithRequirements.map((line) => ({
          key: line.id,
          label: (
            <Space wrap>
              <span>{line.label}</span>
              <Tag>{line.qualityRequirementItems?.length ?? 0} 项</Tag>
            </Space>
          ),
          children: (
            <Space orientation="vertical" size={12} style={{ width: '100%' }}>
              {line.qualityRequirementItems?.map((item, itemIndex) => (
                <div key={item.id ?? itemIndex}>
                  <Space wrap size={6}>
                    <Typography.Text strong>{item.name}</Typography.Text>
                    <Tag>
                      {RESULT_TYPE_LABELS[item.resultType] ?? item.resultType}
                    </Tag>
                    <Tag>必检</Tag>
                    {item.photoRequired ? (
                      <Tag color="processing">必拍现场照片</Tag>
                    ) : null}
                  </Space>
                  <Typography.Paragraph style={{ margin: '4px 0 0' }}>
                    标准：{item.standard || '未填写'}
                    {item.resultType === 'numeric' ? (
                      <>
                        {'；范围：'}
                        {item.lowerLimit ?? '-'} ~ {item.upperLimit ?? '-'}
                        {item.unit ? ` ${item.unit}` : ''}
                        {`；测量 ${item.requiredMeasurementCount ?? 1} 次`}
                      </>
                    ) : null}
                    {item.resultType === 'selection' && item.options?.length ? (
                      <>；选项：{item.options.join('、')}</>
                    ) : null}
                  </Typography.Paragraph>
                  {item.referencePhotoUrls?.length ? (
                    <div style={{ marginTop: 8 }}>
                      <Typography.Text type="secondary">
                        合格参考照片
                      </Typography.Text>
                      <Image.PreviewGroup>
                        <Space
                          wrap
                          size={6}
                          style={{ display: 'flex', marginTop: 4 }}
                        >
                          {item.referencePhotoUrls.map((url, index) => (
                            <Image
                              key={url}
                              src={url}
                              alt={`${item.name}合格参考照片 ${index + 1}`}
                              width={48}
                              height={48}
                              style={{ objectFit: 'cover' }}
                            />
                          ))}
                        </Space>
                      </Image.PreviewGroup>
                    </div>
                  ) : null}
                </div>
              ))}
            </Space>
          ),
        }))}
      />
    </section>
  );
}
