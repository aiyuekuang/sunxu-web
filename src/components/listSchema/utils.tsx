import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { Tag, Typography } from 'antd';
import type { ReactNode } from 'react';
import type {
  CellDisplayFormat,
  ListFieldSchema,
  ListOption,
} from '../listSchema.types';

dayjs.extend(utc);
dayjs.extend(timezone);

export type AnyListField = ListFieldSchema<any, any, any>;

export type ParsedDynamicFieldKey = {
  setKey: string;
  fieldKey: string;
};

/** Parses the unambiguous `dynamic:<setKey>:<fieldKey>` form. Colons are reserved as separators. */
export function parseDynamicFieldKey(
  key: string,
): ParsedDynamicFieldKey | undefined {
  const match = /^dynamic:([^:]+):([^:]+)$/.exec(key);
  if (!match) return undefined;
  return { setKey: match[1], fieldKey: match[2] };
}

export function getPathValue(source: unknown, path?: string | number | readonly (string | number)[]) {
  if (path === undefined) return undefined;
  const parts = Array.isArray(path) ? path : [path];
  return parts.reduce<unknown>((value, part) => {
    if (value === null || value === undefined || typeof value !== 'object') return undefined;
    return (value as Record<string | number, unknown>)[part];
  }, source);
}

export function getFilterPath(field: AnyListField): (string | number)[] {
  const dynamic = parseDynamicFieldKey(field.key);
  if (dynamic) return ['customFilters', dynamic.setKey, dynamic.fieldKey];
  // `dynamic:` is reserved. Leave malformed keys isolated for schema diagnostics to reject.
  if (field.key.startsWith('dynamic:')) return [field.key];
  const explicit = field.filter?.valuePath;
  if (explicit?.length) return [...explicit];
  return [field.key];
}

type MutablePathContainer = Record<string, unknown> | unknown[];

function isArrayIndex(value: string | number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function readPathPart(container: MutablePathContainer, part: string | number) {
  return (container as unknown as Record<string | number, unknown>)[part];
}

function writePathPart(container: MutablePathContainer, part: string | number, value: unknown) {
  (container as unknown as Record<string | number, unknown>)[part] = value;
}

export function setPathValue(
  target: Record<string, unknown>,
  path: readonly (string | number)[],
  value: unknown,
) {
  let cursor: MutablePathContainer = target;
  path.forEach((part, index) => {
    if (index === path.length - 1) {
      writePathPart(cursor, part, value);
      return;
    }
    const current = readPathPart(cursor, part);
    const nextPart = path[index + 1];
    const needsArray = nextPart !== undefined && isArrayIndex(nextPart);
    const hasExpectedShape =
      current !== null &&
      typeof current === 'object' &&
      Array.isArray(current) === needsArray;
    if (!hasExpectedShape) writePathPart(cursor, part, needsArray ? [] : {});
    cursor = readPathPart(cursor, part) as MutablePathContainer;
  });
  return target;
}

export function normalizeFilterValues(value: unknown): unknown {
  if (value === null || value === undefined || value === '') return undefined;
  if (Array.isArray(value)) {
    if (value.length === 0) return undefined;
    const normalized = value.map((item) => normalizeFilterValues(item));
    return normalized.some((item) => item !== undefined) ? normalized : undefined;
  }
  if (typeof value !== 'object') return value;
  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    const normalized = normalizeFilterValues(item);
    if (normalized !== undefined) output[key] = normalized;
  }
  return Object.keys(output).length ? output : undefined;
}

/** Returns a new values root and never mutates a nested object from the previous query. */
export function withoutFilterValue(
  values: Readonly<Record<string, unknown>>,
  path: readonly (string | number)[],
): Record<string, unknown> {
  if (!path.length) return { ...values };
  function remove(container: MutablePathContainer, index: number): MutablePathContainer {
    const copy = Array.isArray(container) ? container.slice() : { ...container };
    const part = path[index];
    if (index === path.length - 1) writePathPart(copy, part, undefined);
    else {
      const child = readPathPart(container, part);
      if (child !== null && typeof child === 'object') {
        writePathPart(copy, part, remove(child as MutablePathContainer, index + 1));
      }
    }
    return copy;
  }
  return (normalizeFilterValues(remove(values as Record<string, unknown>, 0)) ?? {}) as Record<string, unknown>;
}

export function valuesAreApplied(values: Readonly<Record<string, unknown>>) {
  return Object.values(values).filter((value) => normalizeFilterValues(value) !== undefined).length;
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
    return parsed.tz(timeZone).format(dateFormat);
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

export function isMissingCellValue(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
}

export function parseFiniteNumber(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
}

export function formatCellValue<Row>(
  value: unknown,
  row: Row,
  display: AnyListField['display'],
  format: CellDisplayFormat<Row> | undefined,
  options?: readonly ListOption[] | ((row: Row) => readonly ListOption[]),
  copyable = false,
): ReactNode {
  if (isMissingCellValue(value)) return format?.emptyText ?? '—';
  const optionList = typeof options === 'function' ? options(row) : options;
  const option = optionList?.find((item) => Object.is(item.value, value));
  if (display === 'status' || display === 'tag') {
    const label = option?.label ?? String(value);
    const tag = <Tag color={toneColor(option?.tone)}>{label}</Tag>;
    return copyable ? <Typography.Text copyable={{ text: label }}>{tag}</Typography.Text> : tag;
  }
  if (display === 'date' || display === 'dateTime') {
    const result = formatDateValue(value, display, format);
    return copyable ? <Typography.Text copyable>{result}</Typography.Text> : result;
  }
  if (display === 'number' || display === 'quantity' || display === 'currency') {
    const numeric = parseFiniteNumber(value);
    if (numeric === undefined) return String(value);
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
    return copyable ? <Typography.Text copyable={{ text: option.label }}>{tag}</Typography.Text> : tag;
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
