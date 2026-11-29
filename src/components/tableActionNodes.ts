import { Button, Divider, Space, Tag, Typography } from 'antd';
import * as React from 'react';

type ActionNodeProps = {
  children?: React.ReactNode;
  href?: unknown;
  onClick?: unknown;
  onConfirm?: unknown;
};

/** Pure display components are not actions and must not become dead menu entries. */
const STATIC_DISPLAY_TYPES = new Set<unknown>([
  Typography.Text,
  Typography.Title,
  Typography.Paragraph,
  Tag,
  Divider,
]);

/** Flatten the wrappers used by hand-written table action cells. */
export function toActionNodes(rendered: React.ReactNode): React.ReactNode[] {
  return React.Children.toArray(rendered).flatMap((node) => {
    if (!React.isValidElement(node)) return [node];
    const props = node.props as ActionNodeProps | null;
    if (node.type === React.Fragment || node.type === Space) {
      return toActionNodes(props?.children);
    }
    return [node];
  });
}

/** Identify clickable nodes while leaving labels and status text in the cell. */
export function isInteractiveActionNode(node: React.ReactNode): boolean {
  if (!React.isValidElement(node)) return false;
  if (node.type === Button) return true;
  if (STATIC_DISPLAY_TYPES.has(node.type)) return false;

  const props = node.props as ActionNodeProps | null;
  if (
    typeof props?.onClick === 'function' ||
    typeof props?.onConfirm === 'function' ||
    typeof props?.href === 'string'
  ) {
    return true;
  }

  const children = React.Children.toArray(props?.children);
  if (children.some(isInteractiveActionNode)) return true;

  return typeof node.type !== 'string';
}
