import dayjs from 'dayjs';
import { Tag, Typography } from 'antd';
import type { ReactNode } from 'react';
import type {
  CellDisplayFormat,
  ListFieldSchema,
  ListOption,
} from '../listSchema.types';

export type AnyListField = ListFieldSchema<any, any, any>;

export function getPathValue(source: unknown, path?: string | number | readonly (string | number)[]) {
  if (path === undefined) return undefined;
  const parts = Array.isArray(path) ? path : [path];
  return parts.reduce<unknown>((value, part) => {
    if (value === null || value === undefined || typeof value !== 'object') return undefined;
    return (value as Record<string | number, unknown>)[part];
  }, source);
}

export function getFilterPath(field: AnyListField): (string | number)[] {
  const explicit = field.filter?.valuePath;
  if (explicit?.length) return [...explicit];
  const dynamic = /^dynamic:[^:]+:(.+)$/.exec(field.key);
  if (dynamic) return ['customFilters', dynamic[1]];
  return [field.key];
}

export function setPathValue(target: Record<string, unknown>, path: readonly (string | number)[], value: unknown) {
  let cursor = target;
  path.forEach((part, index) => {
    const key = String(part);
    if (index === path.length - 1) {
      cursor[key] = value;
      return;
    }
    const current = cursor[key];
    if (!current || typeof current !== 'object' || Array.isArray(current)) cursor[key] = {};
    cursor = cursor[key] as Record<string, unknown>;
  });
  return target;
}

export function normalizeFilterValues(value: unknown): unknown {
  if (value === null || value === undefined || value === '') return undefined;
  if (Array.isArray(value)) {
    if (value.length === 0) return undefined;
    return value.map((item) => normalizeFilterValues(item));
  }
  if (typeof value !== 'object') return value;
  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    const normalized = normalizeFilterValues(item);
    if (normalized !== undefined) output[key] = normalized;
  }
  return output;
}

export function valuesAreApplied(values: Readonly<Record<string, unknown>>) {
  return Object.values(values).filter((value) => value !== undefined && value !== null && value !== '').length;
}

export function compareValues(left: unknown, right: unknown) {
  if (left === right) return 0;
  if (left === null || left === undefined) return -1;
  if (right === null || right === undefined) return 1;
  if (typeof left === 'number' && typeof right === 'number') return left - right;
  const a = left instanceof Date ? left.getTime() : String(left).toLocaleLowerCase();
  const b = right instanceof Date ? right.getTime() : String(right).toLocaleLowerCase();
  return a < b ? -1 : a > b ? 1 : 0;
}

function resolveFormatValue<Row>(row: Row, format: string | { field: string | readonly (string | number)[] } | undefined) {
  return typeof format === 'object' ? getPathValue(row, format.field) : format;
}

function formatDateValue(value: unknown, display: 'date' | 'dateTime', format: CellDisplayFormat<any> | undefined) {
  const raw = String(value);
  const parsed = dayjs(raw);
  if (!parsed.isValid()) return raw;
  const dateFormat = format?.dateFormat ?? (display === 'date' ? 'YYYY-MM-DD' : 'YYYY-MM-DD HH:mm:ss');
  const timeZone = format?.timeZone;
  // Date-only values are calendar dates, not instants; preserve their literal day.
  if (!timeZone || timeZone === 'local' || (display === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(raw))) {
    return parsed.format(dateFormat);
  }
  try {
    const date = parsed.toDate();
    const parts = new Intl.DateTimeFormat('en', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const monthShort = new Intl.DateTimeFormat('en', { timeZone, month: 'short' }).format(date);
    const monthLong = new Intl.DateTimeFormat('en', { timeZone, month: 'long' }).format(date);
    const tokens: Record<string, string> = {
      YYYY: values.year ?? '',
      YY: (values.year ?? '').slice(-2),
      MMMM: monthLong,
      MMM: monthShort,
      MM: values.month ?? '',
      DD: values.day ?? '',
      HH: values.hour ?? '',
      mm: values.minute ?? '',
      ss: values.second ?? '',
    };
    return dateFormat.replace(/YYYY|MMMM|MMM|YY|MM|DD|HH|mm|ss/g, (token) => tokens[token] ?? token);
  } catch {
    return parsed.format(dateFormat);
  }
}

function toneColor(tone?: ListOption['tone']) {
  if (tone === 'success') return 'success';
  if (tone === 'warning') return 'warning';
  if (tone === 'danger') return 'error';
  if (tone === 'processing') return 'processing';
  if (tone === 'info') return 'processing';
  return 'default';
}

export function formatCellValue<Row>(
  value: unknown,
  row: Row,
  display: AnyListField['display'],
  format: CellDisplayFormat<Row> | undefined,
  options?: readonly ListOption[] | ((row: Row) => readonly ListOption[]),
  copyable = false,
): ReactNode {
  if (value === null || value === undefined || value === '') return format?.emptyText ?? '—';
  const optionList = typeof options === 'function' ? options(row) : options;
  const option = optionList?.find((item) => Object.is(item.value, value));
  if (display === 'status' || display === 'tag') {
    const label = option?.label ?? String(value);
    return <Tag color={toneColor(option?.tone)}>{label}</Tag>;
  }
  if (display === 'date' || display === 'dateTime') {
    const result = formatDateValue(value, display, format);
    return copyable ? <Typography.Text copyable>{result}</Typography.Text> : result;
  }
  if (display === 'number' || display === 'quantity' || display === 'currency') {
    const numeric = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(numeric)) return String(value);
    const precision = typeof format?.precision === 'number' ? Math.max(0, Math.min(20, Math.floor(format.precision))) : undefined;
    const formatted = new Intl.NumberFormat(undefined, {
      minimumFractionDigits: precision,
      maximumFractionDigits: precision ?? (format?.precision === 'auto' ? 6 : 3),
    }).format(numeric);
    const currencyCode = resolveFormatValue(row, format?.currencyCode);
    let result = `${formatted}${display === 'quantity' && resolveFormatValue(row, format?.unit) ? ` ${String(resolveFormatValue(row, format?.unit))}` : ''}`;
    if (display === 'currency' && typeof currencyCode === 'string') {
      try {
        result = new Intl.NumberFormat(undefined, {
          style: 'currency',
          currency: currencyCode,
          maximumFractionDigits: precision ?? 2,
        }).format(numeric);
      } catch {
        result = `${formatted} ${currencyCode}`;
      }
    }
    return copyable ? <Typography.Text copyable>{result}</Typography.Text> : result;
  }
  if (option) {
    const tag = <Tag color={toneColor(option.tone)}>{option.label}</Tag>;
    return tag;
  }
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return copyable ? <Typography.Text copyable>{text}</Typography.Text> : text;
}

export function buildFieldValue<Row>(field: AnyListField, row: Row, rowIndex: number) {
  return field.getValue
    ? field.getValue(row, { fieldKey: field.key, rowIndex })
    : getPathValue(row, field.dataIndex as string | readonly (string | number)[] | undefined);
}

export function stableSerialize(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableSerialize).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => `${JSON.stringify(key)}:${stableSerialize(item)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'undefined';
}
