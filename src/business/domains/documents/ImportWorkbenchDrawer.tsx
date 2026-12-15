import {
  Alert,
  ConfigProvider,
  Drawer,
  Flex,
  Segmented,
  Select,
  Space,
  Typography,
} from 'antd';
import { useEffect, useState } from 'react';
import { useHostPermissionChecker } from '../../providers/BusinessUiProvider';
import { ImportFilePanel } from './ImportFilePanel';
import type {
  ImportTargetType,
  ImportWorkbenchMode,
  ImportWorkbenchOptions,
  ImportWorkbenchTargetOption,
} from './import-workbench-types';

export interface ImportWorkbenchDrawerProps extends ImportWorkbenchOptions {
  open: boolean;
  targetType?: ImportTargetType;
  targets?: ImportWorkbenchTargetOption[];
  title?: string;
  profileId?: string;
  templateFileName?: string;
  description?: string;
  allowWarningsByDefault?: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const labels: Record<ImportWorkbenchMode, string> = {
  create: '仅新增',
  update: '仅更新',
  upsert: '新增并更新',
  opening: '期初库存',
  fill: '带入明细',
};

/**
 * @sunxu-layer business
 * @sunxu-domain documents
 * @sunxu-reason Shares file handling and row diagnostics with document forms. Host supplies permissions, modes, context and mutations.
 */
export default function ImportWorkbenchDrawer({
  open,
  targetType,
  targets,
  title = '批量导入',
  profileId,
  templateFileName,
  description,
  allowWarningsByDefault,
  onClose,
  onSuccess,
  modes,
  context,
  contextFields,
  onComplete,
  scopeIds,
  updateFilter,
  updateTotal,
  updatePartSize,
  renderReceiptActions,
}: ImportWorkbenchDrawerProps) {
  const hasPermission = useHostPermissionChecker();
  const options = targets?.length
    ? targets.filter(
        (item) =>
          !item.requiredPermission || hasPermission(item.requiredPermission),
      )
    : targetType
      ? [
          {
            value: targetType,
            label: title,
            templateFileName,
            description,
            allowWarningsByDefault,
          },
        ]
      : [];
  const [target, setTarget] = useState<ImportTargetType>();
  const [selectedMode, setMode] = useState<ImportWorkbenchMode>();
  const [busy, setBusy] = useState(false);
  const active = options.find((item) => item.value === target) ?? options[0];
  const mode =
    selectedMode && modes?.includes(selectedMode) ? selectedMode : modes?.[0];
  const scopeKey = JSON.stringify([
    profileId,
    active?.value,
    mode,
    context,
    scopeIds,
    updateFilter,
  ]);
  useEffect(() => {
    if (!open) {
      setTarget(undefined);
      setMode(undefined);
      setBusy(false);
    }
  }, [open]);
  useEffect(() => {
    setBusy(false);
  }, [scopeKey]);
  return (
    <Drawer
      title={title}
      open={open}
      size={960}
      onClose={onClose}
      closable={!busy}
      maskClosable={!busy}
      keyboard={!busy}
      destroyOnHidden
    >
      {open &&
        (active ? (
          <Flex vertical gap="middle">
            {options.length > 1 && (
              <Segmented
                block
                disabled={busy}
                value={active.value}
                options={options.map((item) => ({
                  value: item.value,
                  label: item.label,
                }))}
                onChange={(value) => {
                  setTarget(
                    options.find((item) => item.value === value)?.value,
                  );
                  setMode(undefined);
                }}
              />
            )}
            {active.description && (
              <Typography.Text type="secondary">
                {active.description}
              </Typography.Text>
            )}
            {(contextFields || (modes?.length ?? 0) > 1) && (
              <Space wrap>
                {modes && modes.length > 1 && (
                  <Select
                    disabled={busy}
                    aria-label="导入方式"
                    value={mode}
                    style={{ width: 160 }}
                    options={modes.map((value) => ({
                      value,
                      label: labels[value],
                    }))}
                    onChange={setMode}
                  />
                )}
                <ConfigProvider componentDisabled={busy}>
                  {contextFields}
                </ConfigProvider>
              </Space>
            )}
            <ImportFilePanel
              key={scopeKey}
              targetType={active.value}
              fileLabel={active.templateFileName ?? active.label}
              allowWarningsByDefault={active.allowWarningsByDefault}
              onBusy={setBusy}
              mode={mode}
              profileId={profileId}
              context={context}
              scopeIds={scopeIds}
              updateFilter={updateFilter}
              updateTotal={updateTotal}
              updatePartSize={updatePartSize}
              renderReceiptActions={renderReceiptActions}
              onComplete={onComplete}
              onSuccess={() => {
                onSuccess?.();
                if (!mode) onClose();
              }}
            />
          </Flex>
        ) : (
          <Alert title="当前没有可导入的目标" type="warning" />
        ))}
    </Drawer>
  );
}
