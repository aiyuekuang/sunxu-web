# FormSchema 设计

状态：API 冻结，首版实现已接入组件目录。2026-11-29 已在新增/编辑状态下检查 1440×1000 桌面与 390×844 窄屏渲染；截图和 DOM 几何、横向溢出证据记录在 [`proof/ui-audit/form-schema/geometry.json`](../proof/ui-audit/form-schema/geometry.json)。TypeScript 类型检查和生产构建通过。键盘/读屏、禁用与缺失 renderer 状态、依赖字段变更交互，以及受保护的 MES Admin 页面接入验收仍为 `UNVERIFIED`。

## 1. 决策

新增通用复合组件 `SchemaForm`，由 TypeScript `FormSchema<Values>` 驱动标准记录表单的字段、分组、响应式列数、字段校验和依赖条件。组件直接使用 Ant Design `Form`、`Form.Item` 和基础输入组件，不依赖 ProComponents，也不导入、兼容或转换 ProForm schema。

`SchemaForm` 拥有表单字段区的统一 UI：纵向标签、分组层级、字段顺序、控件类型、校验反馈和响应式栅格。宿主选择页面、Modal 或 Drawer 容器，决定标题/宽度/开关时机和固定操作区，提供编辑数据、权限结果、服务请求、DTO 映射、提交反馈与成功后的刷新/关闭。Schema 是应用配置，不是 JSON 低代码、表达式语言或服务端页面定义。

字段复用有明确价值：MES Admin 基线快照统计到 `ModalForm` 142 处/89 个文件、`DrawerForm` 16 处/15 个文件、业务 `FormDrawer` 21 处/17 个文件、`DocumentModalForm` 21 处/14 个文件；但字段与工作流差异很大，因此仅抽取稳定字段层，不把所有表单统一成一个容器或业务流程组件。统计来自 [ListSchema 设计与 MES 静态盘点](./list-schema-design-2026-11-28.md#68-表单专用表格与操作闭环的专项结论)，来源仓固定为 `mes-main/mes-admin` HEAD `ef2f8274d116ed4c0950a949959c4391eb2347c0`。

## 2. MES 证据与边界

| 场景 | 仓库证据 | 对 FormSchema 的决定 |
| --- | --- | --- |
| 普通新增/编辑字段 | [设备列表 `formDrawer`](../../mes-main/mes-admin/src/pages/equipment/list/index.tsx#L676) 将创建服务与 `EquipmentFormFields` 子树分开；[设备维护](../../mes-main/mes-admin/src/pages/equipment/maintenance/index.tsx#L404) 使用同一列表壳注入 `createFn` 和字段 JSX。`ListPageShell.formDrawer` 只有 title、create/update handler、width、variant 和 children，[契约](../../mes-main/mes-admin/src/components/shells/ListPageShell.tsx#L116)。 | 新组件承接标准字段与布局；宿主仍拥有表单容器、服务与成功后列表刷新。ListSchema 只挂接创建/编辑动作或宿主入口。 |
| 条件字段、嵌套值与业务转换 | [FQC 规则](../../mes-main/mes-admin/src/pages/quality/fqc-rules/index.tsx#L139) 使用相同 ModalForm 处理创建/编辑、按 `scopeType` 展示物料/系列选择、加载远程候选，并在 `onFinish` 把互斥字段转换成服务 DTO；[会计匹配规则](../../mes-main/mes-admin/src/pages/accounting/determination-rules/index.tsx#L255) 的多个普通 `ProFormSelect` 使用稳定嵌套名 `['matchConditions', 'direction'/'partyType'/...]`。 | `dependencies`、条件显隐/禁用、静态选项和校验进入 schema；单记录对象的一层类型化 NamePath 进入 schema；远程业务选择器由具名 renderer 注入；DTO 转换继续在宿主 `onFinish`。 |
| 业务动作/确认表单 | [工装操作](../../mes-main/mes-admin/src/pages/equipment/tooling/index.tsx#L1081) 的结束使用表单根据当前会话校验目标、补充业务说明，再调用操作服务；它不是标准记录 CRUD。 | 字段层可复用；动作目标、权限/状态检查、请求、文案和成功关闭仍留在业务宿主。 |
| 保养完成与明细 | [设备维护完成表单](../../mes-main/mes-admin/src/pages/equipment/maintenance/index.tsx#L806) 以 `record` 映射 `initialValues`，子项包含逐步骤结果、备注和照片，提交后刷新。 | 有重复价值的基础字段可由 schema 声明；步骤行、图片策略和完成业务语义留给领域表单/renderer。 |
| 动态明细与公式 | MES 快照记录 `ProFormList`、`Form.List` 及 `EditableProTable` 编辑用法；[凭证分录](../../mes-main/mes-admin/src/pages/accounting/vouchers/editor.tsx#L625) 包含多行可编辑、借贷合计、条件外币字段和粘贴导入。 | 首版不提供 `Form.List`、行项目计算、单元格编辑或表格公式 DSL；这些能力进入领域表单，满足跨业务稳定复用后单独评审。 |
| 导入 | `ListPageShell.importConfig` 在基线有 3 个入口，使用独立 `ImportDrawer`；[设备导入](../../mes-main/mes-admin/src/pages/equipment/list/index.tsx#L663) 涉及模板下载、Excel/行数限制、解析和导入服务。 | 导入/预览/模板/逐行错误不属于字段 schema。 |
| 服务端自定义字段 | MES 通过宿主能力请求字段 schema 与值；Sunxu 已有 [CustomFieldFormSection](../src/business/domains/documents/CustomFieldFormSection.tsx) 承担文档域自定义字段流程。 | 不复制专用的动态字段协议。需要时由业务组件接入现有能力，或通过 FormSchema 的自定义 renderer 组合。 |

以上均为静态源码证据，不据此推断运行时权限、请求结果或完整字段覆盖。ListSchema 盘点明确指出：独立 FormSchema 及每个表单的校验、错误恢复和状态机尚未逐一审计。

## 3. 首版 API

### `FormSchema<Values>`

```ts
type FormSchema<Values extends object> = {
  id: string;
  schemaVersion: string | number;
  layout?: { columns?: 1 | 2 | 3 };
  sections: readonly FormSchemaSection<Values>[];
};

type FormSchemaSection<Values extends object> = {
  key: string;
  title?: string;
  visibleWhen?: (values: Readonly<Values>) => boolean;
  fields: readonly FormFieldSchema<Values>[];
};
```

`sections` 和 `fields` 数组就是屏幕阅读与键盘 Tab 顺序；不提供 CSS 重排。`section.visibleWhen(values)` 隐藏整个分组，字段分别用字段级 `visibleWhen` 控制；条件隐藏字段的值保留策略由 `preserve` 决定。`layout.columns` 是宽屏最大列数，默认 2，窄视口固定单列。组件不读取 Modal/Drawer 的容器宽度，也不按容器宽度自动降列；窄 Modal/Drawer 的 schema 必须显式设为 `layout: { columns: 1 }`。字段 `span: 'full'` 跨满当前行；长文本默认跨满。分组标题有任务意义时用原生 `fieldset/legend` 呈现，不为装饰堆叠卡片。

### 字段

`FormFieldSchema<Values>` 的 `name` 是 `keyof Values` 顶层字段或单层嵌套对象 NamePath，`label` 为可见业务名称。MES 静态扫描计到 228 处 `name={[...]}`，其中至少 124 处是 `Form.Item`；普通单记录也存在嵌套对象字段，因此首版不能只支持顶层 key。首版类型接受顶层字段和 `[parentObject, childKey]`；不接受数组索引路径，动态行/`Form.List` 留给领域表单。更深嵌套如果出现稳定复用需求再扩展路径类型，复杂结构可用具名 renderer。首版内置控件为：

| `control` | 配置 | 控件与值语义 |
| --- | --- | --- |
| `text` | `placeholder`、`maxLength`、`autoComplete` | AntD `Input`，短文本与编码；编码类提示由宿主选用合适的 `autoComplete`。 |
| `textarea` | `placeholder`、`maxLength`、`rows` | AntD `Input.TextArea`，默认全行；允许用户按需调整文本区域。 |
| `number` | `min`、`max`、`precision`、`step` | AntD `InputNumber`；编号、电话等标识值应使用文本字段，业务数量单位/派生仍由宿主定义。 |
| `select` | `options`、`showSearch`、`allowClear` | AntD `Select` 单选。`options` 可为静态数组或基于当前 values 的纯同步函数；长选项默认启用本地搜索。 |
| `multiSelect` | 同 `select` | AntD `Select mode="multiple"`；空值归一和 DTO 变换由宿主处理。 |
| `radio` | `options` | AntD `Radio.Group`，适合少量可见互斥选项；不按选项数偷偷更换语义。 |
| `switch` | 无额外配置 | AntD `Switch`，Form.Item 使用 `checked` 值属性。 |
| `date` / `dateRange` / `dateTime` | `format` | AntD 日期控件；Form 值是 AntD 当前日期对象，由宿主映射到 API 日期/时区格式。 |
| `custom` | `rendererKey`、可选 `valuePropName` | 宿主注入的单字段控件；依赖、请求、加载/错误/重试由 renderer/宿主处理。 |

字段公共属性为 `name`、`label`、`span`、`placeholder`、`rules: readonly FormRule[]`、`tooltip`、`validateTrigger`、`dependencies`、`visibleWhen`、`disabledWhen`、`clearOnDependencyChange` 和 `preserve`。`FormFieldSchema<Values>` 将 `name`、`control` 和控件值关联：文本控件只接受 string 字段，数字控件只接受 number 字段，单选候选值与字段值匹配，多选候选值与字段数组元素匹配；一层对象路径也按其子字段值推导。日期值为 Dayjs，日期范围为 Dayjs 二元组。类型约束能捕获常见配置错误，动态 renderer 的领域语义仍由宿主负责。`radio` 控件使用可见字段 label 作为 `aria-labelledby` 名称来源。

`FormRule` 沿用 Ant Design 校验契约。`number.min/max` 同时配置 InputNumber 的输入边界和 Form 数值校验规则，例如 `min: 0.1` 会使提交值 `0` 校验失败，不能只依赖控件交互限制。`dependencies` 控制条件 renderer 更新并触发相关字段重新校验。`disabledWhen(values) === true` 时控件禁用、该字段规则不参与提交校验，且先前的字段错误会清除，避免成为首个错误焦点。`clearOnDependencyChange` 只响应用户字段变更（AntD `onValuesChange`）；依赖清值按 schema 字段继续级联，循环引用在一次变更内最多清空每个字段一次。宿主通过 `setFieldsValue`、`setFieldValue` 或 `resetFields` 加载/重置记录时，组件不自动清理依赖字段，数据一致性由宿主负责。若依赖改变会让当前值失效，显式开启 `clearOnDependencyChange`；条件隐藏时是否保留值由 `preserve` 决定，默认遵循 AntD 的保留行为。

### `SchemaForm<Values>` 组件

```tsx
<SchemaForm
  schema={schema}
  form={form}
  initialValues={record}
  disabled={saving}
  aria-labelledby="form-title"
  renderers={renderers}
  onValuesChange={handleValuesChange}
  onFinish={handleSubmit}
/>
```

组件使用受控的 AntD `FormInstance<Values>`；表单初始化、验证、字段状态和提交由 AntD Form 承担。`onFinish`、`onValuesChange` 与 `onFinishFailed` 由宿主注入。宿主 Modal/Drawer footer 可以调用 `form.submit()`，不需要把操作按钮放进 schema。

| API | 用途/边界 |
| --- | --- |
| `schema` | 字段定义、组顺序、显示布局和依赖条件。 |
| `form` | 宿主创建并持有的 AntD Form 实例，用于加载/重置数据和触发外置 footer 的提交。 |
| `initialValues` | 类型为 `DeepPartial<Values>`，可提供部分字段及部分嵌套对象；创建/编辑数据由宿主提供，记录切换后的重置由宿主调用 `form.resetFields/setFieldsValue`。它只用于 Form 的初始值，不代替记录切换时的宿主重置。 |
| `disabled` | 提交中等宿主全表单禁用状态。 |
| `renderers` | `rendererKey -> ({ field, form, values, disabled }) => ReactElement`；必须返回一个可由 Form.Item 控制的单一控件，不接管整个表单布局。 |
| `onValuesChange/onFinish/onFinishFailed` | 宿主业务状态和请求边界；失败回调由宿主收到，随后组件聚焦首个普通错误字段，或缺 renderer 字段的可见诊断提示。组件不请求服务、不判断权限、不显示业务成功 toast。 |
| `aria-labelledby` | 关联宿主可见标题；同页多个表单时应提供。 |

自定义 renderer 的单控件通过 `valuePropName`（默认 `value`，也可 `checked`）接收 Form 值和 `onChange`；AntD Form.Item 还会注入 `id`，并根据校验/帮助状态注入 `aria-describedby`、`aria-invalid`、`aria-required`。Form.Item 会把 ref 传给支持 ref 的控件；React 19 自定义控件应在 props 中声明 ref 并转交给实际可聚焦控件。`FormSchemaCustomControlProps<Value, RefTarget, ChangeArgs>` 是控件 props 的公开类型辅助，用具体 value、ref target 和事件参数类型约束控件，并包含上述注入属性。不要从 renderer 返回多个并列控件；多控件组合需要在 renderer 内部把一个受控值映射到内部 UI，或留给领域表单。缺失 renderer 时组件仍注册隐藏 Form.Item、保留该字段规则并添加失败校验，同时显示可聚焦的可见诊断提示；提交失败首错命中该字段时焦点转到诊断提示，而不是 display:none 字段。

已有 AntD Form 或 ProForm 可使用 `SchemaFormFields`，并在容器的 `onValuesChange` 中调用 `clearFormSchemaDependentValues` 处理依赖清空。字段的 `extra` 用于展示持续可见的说明。需要检查自定义字段与 renderer 的值类型时，使用 `createFormSchemaRenderer<Values, Value>` 注册回调，并以 `FormSchemaForRenderers` 声明配置。

## 4. 与 ProForm 的使用边界

项目已从根入口直接公开 ProComponents：[`src/index.ts`](../src/index.ts#L3-L5) 汇总组件和 upstream 导出；[`src/upstream.ts`](../src/upstream.ts#L182-L198) 包含 `ProForm`、`ProFormList`、`ProFormDependency`、ProForm 各类字段和上传控件。它们继续作为可直接使用的公开 API，不由 FormSchema 排除、包装或转换。

FormSchema 的复用价值是统一 Sunxu 自有的 AntD `Form` 字段声明、分组顺序、窄屏/多列排版、基础校验及同步字段依赖；schema 由应用 TypeScript 类型检查，宿主持有表单实例、容器、请求、权限、提交和 DTO 映射。它适用于重复的单记录标准表单，尤其是宿主只需要稳定字段结构而不需要 ProForm 页面模板的场景。ProForm 已满足的高级表单组合、列表字段、异步实体选择、上传或长流程继续从项目根出口直接选用 ProForm/领域组件；不为了统一而迁移这些场景。该边界来自项目公开出口和 MES 静态场景证据，不代表 FormSchema 替代 ProForm 的能力范围。

## 5. 动态选项、依赖与值转换

- 静态枚举使用 `options` 数组；受其他字段影响但无需请求的候选使用 `options(values)`，并把所有读取字段列入 `dependencies`。函数必须纯同步，只决定候选，不执行网络副作用。
- 需要远程搜索、分页、当前值回显、权限差异或异步失败恢复的候选不使用通用 `optionSource`。MES 物料、供应商、设备、工单等 selector 有业务标签与当前记录回显语义；通过 `rendererKey` 接现有领域 picker/宿主能力，避免在表单 schema 内复制第二套远程加载状态机。
- 表单值转换不进入 `FormSchema`。日期序列化、清空值规范、跨字段 DTO 组合、计算字段和创建/编辑差异由宿主 `onFinish` 做；例如 MES FQC 规则提交根据 `scopeType` 清理互斥的 `materialId/familyId`。schema 校验器只阻止不合法输入，不构造业务请求。
- `dependencies` 只用于字段联动和相关校验，不隐式改变容器、标题或流程步骤。依赖变化是否清空值必须由 `clearOnDependencyChange` 明确声明。

## 6. 不纳入首版

- Modal/Drawer/Page/Steps 容器、标题、宽度、开关、固定 footer、关闭确认和草稿恢复。
- 请求、权限、授权状态机、成功/失败业务文案、提交后路由/刷新、DTO/URL/日期 codec。
- ProForm/BetaSchemaForm schema 兼容或自动转换；原始 `fieldProps`、`formItemProps`、`colProps`、任意 AntD 属性透传；任意 JSX 替代字段结构。
- 上传/图片策略、远程实体选择、动态业务字段协议、`Form.List`、可编辑行项目、公式、导入和多步向导。稳定复用成立时分别复用领域组件或重新评审独立 API。
- 只读详情、筛选查询或列表筛选状态；列表筛选继续归 `ListSchema.query + fields[].filter`，不能反向把它包装成新增/编辑表单。

## 7. 组件契约与验收状态

| 单元 | Layer / 职责 | 状态与当前证据 |
| --- | --- | --- |
| `SchemaForm` | 通用复合；按 schema 输出 AntD Form、分组和字段，不拥有业务提交流程 | Catalog 真实路由在 1470×801 桌面视口验证了 Radio.Group 可访问名称、disabledWhen required 字段不阻断提交、缺 renderer 首错聚焦可见诊断；DOM 文档宽度与视口宽度相同（1470px）。真实读屏器验证和手机视口仍为 `UNVERIFIED`。 |
| `FormSchemaPage` | 目录示例；示范分组、响应式字段、静态/依赖选项、校验、自定义 renderer 和外置提交 | 由 Catalog 根路由承载；交互/响应式验收由集成任务留证。 |

可见文案必须标识字段或帮助完成输入；字段错误由 AntD Form.Item 呈现，提交失败时 FormSchema 将焦点移到首个普通错误字段，缺 renderer 的诊断错误则聚焦可见诊断提示。长表单的全局/分组错误摘要、错误导航与跨区恢复策略由宿主提供；FormSchema 不承诺统一错误摘要。字段区使用 AntD Form 的语义标签/错误关联，动态分组使用 `fieldset/legend`。Catalog DOM 快照显示 Radio.Group 的 `aria-labelledby` 指向可见“计划类型”字段标题；AntD Group 的真实读屏器输出仍待验收，标记 `UNVERIFIED`。表单容器、表单滚动和固定 footer 继续复用 `FormScreenContainer` / `StickyActionBar` 或 AntD Modal/Drawer 的宿主组合。

### Modern Web Guidance

- `forms`：使用 AntD `Form` 作为真实表单根节点；有意义的分组输出 `fieldset/legend`，业务 label 始终可见，校验仍走 Form.Item。指南要求“Use the `<form>` element to wrap interactive controls for data collection.”
