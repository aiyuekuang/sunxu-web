import { AutoComplete, Button, Input, Spin } from 'antd';
import dayjs from 'dayjs';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { useBatchSuggestCapabilities } from '../../providers/BusinessUiProvider';
import { useScanGun } from '../../hooks/useScanGun';
import { isBatchSuggestionVisible } from './batch-suggestion-visibility';
import type {
  BatchSuggestionMode,
  BatchSuggestionRecord,
} from '../manufacturing/batch-suggest-types';

interface BatchOption {
  value: string;
  label: ReactNode;
  batch: BatchSuggestionRecord;
}

export interface BatchSuggestInputProps {
  materialId?: string;
  warehouseId?: string;
  locationId?: string;
  ownerType?: string;
  customerId?: string;
  ownerRefId?: string;
  value?: string;
  onChange?: (value: string) => void;
  onSelectBatch?: (batch: BatchSuggestionRecord) => void;
  placeholder?: string;
  disabled?: boolean;
  /** 需要仓库范围的业务可在选仓前禁用候选。 */
  requireWarehouse?: boolean;
  maxLength?: number;
  style?: CSSProperties;
  pageSize?: number;
  mode?: BatchSuggestionMode;
  sourceDocType?: string;
}

function formatQty(value: number | string | null | undefined): string {
  const normalized = Number(value ?? 0);
  if (!Number.isFinite(normalized)) return '0';
  return normalized.toFixed(4).replace(/\.?0+$/, '');
}

function buildOptionLabel(
  batch: BatchSuggestionRecord,
  statusText?: Readonly<Record<string, string>>,
): ReactNode {
  const batchStatusText = batch.status
    ? statusText?.[batch.status]
    : undefined;
  const locationText =
    batch.location?.pathName ??
    batch.storageLocationSnapshot ??
    (batch.locationId ? '已指定仓位' : '仓库级库存');
  const extras = [
    batchStatusText,
    batch.expiryDate ? `有效期 ${batch.expiryDate}` : undefined,
    `库存 ${formatQty(batch.qty)}`,
    batch.warehouse?.name,
    locationText,
  ].filter(Boolean);

  return (
    <div style={{ lineHeight: 1.4 }}>
      <div>{batch.batchNo}</div>
      {extras.length > 0 ? (
        <div style={{ color: '#8c8c8c', fontSize: 12 }}>
          {extras.join(' · ')}
        </div>
      ) : null}
    </div>
  );
}

/**
 * @sunxu-layer business
 * @sunxu-domain inventory
 * @sunxu-reason Retains host batch visibility and scan matching while the host supplies batch records and status wording.
 */
export function BatchSuggestInput({
  materialId,
  warehouseId,
  locationId,
  ownerType,
  customerId,
  ownerRefId,
  value,
  onChange,
  onSelectBatch,
  placeholder = '优先选择或扫码已有批次',
  disabled = false,
  mode = 'outbound',
  requireWarehouse = mode === 'outbound',
  maxLength = 64,
  style,
  pageSize = 20,
  sourceDocType,
}: BatchSuggestInputProps) {
  const capabilities = useBatchSuggestCapabilities();
  const [options, setOptions] = useState<BatchOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [scanError, setScanError] = useState(false);
  const [scanEnabled, setScanEnabled] = useState(false);
  const requestIdRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unmountedRef = useRef(false);
  const focusedRef = useRef(false);
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const fetchOptions = useCallback(
    async (keyword?: string): Promise<BatchSuggestionRecord[]> => {
      const listBatches = capabilities?.listBatches;
      if (!materialId || disabled || (requireWarehouse && !warehouseId) || !listBatches) {
        setOptions([]);
        setLoading(false);
        return [];
      }

      const requestId = ++requestIdRef.current;
      setLoading(true);
      setLoadError(false);
      let visibleBatches: BatchSuggestionRecord[] = [];
      try {
        const result = await listBatches({
          page: 1,
          pageSize,
          keyword: keyword?.trim() || undefined,
          materialId,
          warehouseId: warehouseId || undefined,
          locationId: locationId || undefined,
          ownerType,
          customerId,
          ownerRefId,
          status: mode === 'outbound' ? 'available' : undefined,
          excludeExpired: mode === 'outbound',
          sourceDocType,
        });

        if (unmountedRef.current || requestId !== requestIdRef.current) {
          return [];
        }

        const batches = result?.list ?? [];
        visibleBatches = batches.filter((batch) =>
          isBatchSuggestionVisible(batch, mode, dayjs().format('YYYY-MM-DD')),
        );
        setOptions(
          visibleBatches.map((batch) => ({
            value: batch.batchNo,
            label: buildOptionLabel(batch, capabilities?.statusText),
            batch,
          })),
        );
      } catch {
        if (!unmountedRef.current && requestId === requestIdRef.current) {
          setOptions([]);
          setLoadError(true);
        }
        return [];
      } finally {
        if (!unmountedRef.current && requestId === requestIdRef.current) {
          setLoading(false);
        }
      }
      return visibleBatches;
    },
    [
      capabilities,
      customerId,
      disabled,
      materialId,
      locationId,
      mode,
      ownerRefId,
      ownerType,
      pageSize,
      requireWarehouse,
      sourceDocType,
      warehouseId,
    ],
  );

  useEffect(() => {
    // 范围变化后，旧请求和延迟搜索都不得覆盖新范围。
    requestIdRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
    setOptions([]);
    setLoading(false);
    setLoadError(false);
    if (focusedRef.current) void fetchOptions(valueRef.current);
    return () => {
      requestIdRef.current += 1;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [fetchOptions]);

  const scheduleFetch = useCallback(
    (keyword: string) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      requestIdRef.current += 1;
      setLoading(false);
      setLoadError(false);
      timerRef.current = setTimeout(() => void fetchOptions(keyword), 250);
    },
    [fetchOptions],
  );

  const handleChange = useCallback(
    (nextValue: string) => {
      setScanError(false);
      onChange?.(nextValue);
    },
    [onChange],
  );

  const handleSearch = useCallback(
    (keyword: string) => scheduleFetch(keyword),
    [scheduleFetch],
  );

  const handleScan = useCallback(
    async (code: string) => {
      if (code.length > maxLength) {
        setScanError(true);
        return;
      }
      setScanError(false);
      onChange?.(code);
      const batches = await fetchOptions(code);
      const matchedBatch = batches.find((batch) => batch.batchNo === code);
      if (matchedBatch) onSelectBatch?.(matchedBatch);
    },
    [fetchOptions, maxLength, onChange, onSelectBatch],
  );

  useScanGun({
    enabled: scanEnabled && !disabled && Boolean(materialId),
    onScan: handleScan,
  });

  const notFoundContent = useMemo(() => {
    if (!materialId) return '请先选择物料';
    if (requireWarehouse && !warehouseId) return '请先选择仓库';
    if (loading) {
      return (
        <div style={{ padding: '4px 0', textAlign: 'center' }}>
          <Spin size="small" />
        </div>
      );
    }
    return '未找到匹配批次，可继续手动输入';
  }, [loading, materialId, requireWarehouse, warehouseId]);

  return (
    <div data-scan-scope="batch-suggest-input" style={style}>
      <AutoComplete
        value={value ?? ''}
        options={options}
        style={{ width: '100%' }}
        allowClear
        disabled={disabled || !materialId || (requireWarehouse && !warehouseId)}
        filterOption={false}
        notFoundContent={notFoundContent}
        onChange={handleChange}
        onSelect={(_, option) => {
          const selectedOption = option as BatchOption;
          onSelectBatch?.(selectedOption.batch);
        }}
        onSearch={handleSearch}
        placeholder={materialId ? placeholder : '请先选择物料'}
        onFocus={() => {
          focusedRef.current = true;
          setScanEnabled(true);
          if (timerRef.current) clearTimeout(timerRef.current);
          void fetchOptions();
        }}
        onBlur={() => {
          focusedRef.current = false;
          setScanEnabled(false);
        }}
      >
        {/* Keep the suffix mounted so loading cannot replace the focused input. */}
        <Input
          maxLength={maxLength}
          suffix={
            <span
              aria-hidden="true"
              style={{ display: 'inline-flex', width: 14, height: 14, alignItems: 'center' }}
            >
              {loading ? <Spin size="small" /> : null}
            </span>
          }
        />
      </AutoComplete>
      {scanError ? <div role="alert">批号不能超过 {maxLength} 个字符</div> : null}
      {loadError ? (
        <div role="alert">
          批号查询失败，可手动输入
          <Button type="link" size="small" onClick={() => void fetchOptions(value)}>
            重试
          </Button>
        </div>
      ) : null}
    </div>
  );
}
