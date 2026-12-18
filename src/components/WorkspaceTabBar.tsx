import { Button, Dropdown, Tabs, theme, type MenuProps } from "antd";
import {
  CloseOutlined,
  EllipsisOutlined,
  ReloadOutlined,
  VerticalLeftOutlined,
  VerticalRightOutlined,
} from "@ant-design/icons";
import type { CSSProperties, ReactNode } from "react";

export type WorkspaceTab = {
  key: string;
  label: ReactNode;
  /** Set to false for a tab that must remain open. */
  closable?: boolean;
};

export type WorkspaceTabAction =
  | "close-left"
  | "close-right"
  | "close-others"
  | "refresh";

export type WorkspaceTabBarProps = {
  tabs: readonly WorkspaceTab[];
  activeKey: string;
  onChange: (key: string) => void;
  onClose: (key: string) => void;
  /** Omit to hide the actions menu. The host performs the requested operation. */
  onAction?: (action: WorkspaceTabAction, activeKey: string) => void;
  className?: string;
};

/** Navigation between open workspaces. Routing and page lifetime belong to the host. */
export function WorkspaceTabBar({
  tabs,
  activeKey,
  onChange,
  onClose,
  onAction,
  className,
}: WorkspaceTabBarProps) {
  const { token } = theme.useToken();
  const activeIndex = tabs.findIndex((tab) => tab.key === activeKey);
  const canClose = (tab: WorkspaceTab) =>
    tabs.length > 1 && tab.closable !== false;
  const menu: MenuProps["items"] = [
    {
      key: "close-left",
      label: "关闭左侧",
      icon: <VerticalRightOutlined />,
      disabled: !tabs.slice(0, Math.max(0, activeIndex)).some(canClose),
    },
    {
      key: "close-right",
      label: "关闭右侧",
      icon: <VerticalLeftOutlined />,
      disabled: activeIndex < 0 || !tabs.slice(activeIndex + 1).some(canClose),
    },
    {
      key: "close-others",
      label: "关闭其他",
      icon: <CloseOutlined />,
      disabled: !tabs.some((tab) => tab.key !== activeKey && canClose(tab)),
    },
    { type: "divider" },
    {
      key: "refresh",
      label: "刷新",
      icon: <ReloadOutlined />,
      disabled: activeIndex < 0,
    },
  ];

  if (!tabs.length) return null;

  return (
    <nav
      aria-label="工作区页签"
      className={["sxw-workspace-tabs", className].filter(Boolean).join(" ")}
      style={
        {
          "--sxw-workspace-tab-primary": token.colorPrimary,
          "--sxw-workspace-tab-surface": token.colorBgContainer,
          "--sxw-workspace-tab-border": token.colorBorderSecondary,
          "--sxw-workspace-tab-text": token.colorTextSecondary,
        } as CSSProperties
      }
    >
      <Tabs
        type="editable-card"
        hideAdd
        tabBarGutter={0}
        activeKey={activeKey}
        onChange={onChange}
        onEdit={(key, action) => {
          if (action === "remove") onClose(String(key));
        }}
        items={tabs.map((tab) => ({ ...tab, closable: canClose(tab) }))}
        classNames={{
          item: "sxw-workspace-tabs__item",
          remove: "sxw-workspace-tabs__remove",
          header: "sxw-workspace-tabs__header",
          indicator: "sxw-workspace-tabs__indicator",
        }}
        styles={{ body: { display: "none" } }}
        tabBarExtraContent={
          onAction ? (
            <Dropdown
              trigger={["click"]}
              menu={{
                items: menu,
                onClick: ({ key }) =>
                  onAction(key as WorkspaceTabAction, activeKey),
              }}
            >
              <Button
                type="text"
                aria-label="页签操作"
                icon={<EllipsisOutlined />}
              />
            </Dropdown>
          ) : undefined
        }
      />
    </nav>
  );
}
