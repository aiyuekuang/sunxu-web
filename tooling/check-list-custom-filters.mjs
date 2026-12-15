#!/usr/bin/env node
import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const sourceExtension = /\.(?:[cm]?[jt]s|[jt]sx)$/;
const skippedDirectories = new Set(['node_modules', 'dist', 'coverage', 'vendor']);
const transparentExpressions = new Set([
  'ParenthesizedExpression',
  'TSAsExpression',
  'TSNonNullExpression',
  'TSSatisfiesExpression',
  'TSTypeAssertion',
]);
const scopeNodes = new Set(['Program', 'BlockStatement', 'TSModuleBlock']);
const formSchemaTypes = new Set(['FormFieldSchema', 'FormSchema', 'FormSchemaCustomField', 'FormSchemaForRenderers']);
const listSchemaTypes = new Set(['ListSchema', 'ListSchemaForRenderers']);
const typeWrappers = new Set(['NonNullable', 'Readonly', 'Partial', 'Required', 'Pick', 'Omit']);

function projectTypeScriptNode(ts, sourceFile, original) {
  if (!original) return undefined;
  const project = (child) => projectTypeScriptNode(ts, sourceFile, child);
  const kind = original.kind;
  const start = original.getStart(sourceFile);
  const result = (type, fields) => ({ type, start, ...fields });
  const children = [];
  const projectProperty = (value) => {
    const computed = ts.isComputedPropertyName(original.name);
    return result('Property', {
      key: project(computed ? original.name.expression : original.name),
      value: project(value),
      computed,
    });
  };

  switch (kind) {
    case ts.SyntaxKind.Identifier:
      return result('Identifier', { name: original.text });
    case ts.SyntaxKind.StringLiteral:
    case ts.SyntaxKind.NoSubstitutionTemplateLiteral:
      return result('Literal', { value: original.text });
    case ts.SyntaxKind.VariableDeclaration:
      return result('VariableDeclarator', { id: project(original.name), init: project(original.initializer), typeAnnotation: project(original.type) });
    case ts.SyntaxKind.ArrowFunction:
      return result('ArrowFunctionExpression', { params: original.parameters.map(project), body: project(original.body) });
    case ts.SyntaxKind.FunctionExpression:
      return result('FunctionExpression', { id: project(original.name), params: original.parameters.map(project), body: project(original.body) });
    case ts.SyntaxKind.FunctionDeclaration:
      return result('FunctionDeclaration', { id: project(original.name), params: original.parameters.map(project), body: project(original.body) });
    case ts.SyntaxKind.CallExpression:
      return result('CallExpression', { callee: project(original.expression), arguments: original.arguments.map(project) });
    case ts.SyntaxKind.ReturnStatement:
      return result('ReturnStatement', { argument: project(original.expression) });
    case ts.SyntaxKind.ArrayLiteralExpression:
      return result('ArrayExpression', { elements: original.elements.map(project) });
    case ts.SyntaxKind.BinaryExpression:
      return result('BinaryExpression', { left: project(original.left), right: project(original.right), operator: ts.SyntaxKind[original.operatorToken.kind] });
    case ts.SyntaxKind.JsxElement:
      return result('JSXElement', { openingElement: project(original.openingElement), children: original.children.map(project) });
    case ts.SyntaxKind.JsxFragment:
      return result('JSXFragment', { children: original.children.map(project) });
    case ts.SyntaxKind.JsxText:
      return result('JSXText', { text: original.text });
    case ts.SyntaxKind.Block:
      return result('BlockStatement', { body: original.statements.map(project) });
    case ts.SyntaxKind.ObjectLiteralExpression:
      return result('ObjectExpression', { properties: original.properties.map(project) });
    case ts.SyntaxKind.PropertyAssignment:
      return projectProperty(original.initializer);
    case ts.SyntaxKind.ShorthandPropertyAssignment:
      return projectProperty(original.name);
    case ts.SyntaxKind.SpreadAssignment:
      return result('SpreadElement', { argument: project(original.expression) });
    case ts.SyntaxKind.ParenthesizedExpression:
    case ts.SyntaxKind.NonNullExpression:
    case ts.SyntaxKind.AsExpression:
    case ts.SyntaxKind.SatisfiesExpression:
    case ts.SyntaxKind.TypeAssertionExpression: {
      const expressions = {
        [ts.SyntaxKind.ParenthesizedExpression]: 'ParenthesizedExpression',
        [ts.SyntaxKind.NonNullExpression]: 'TSNonNullExpression',
        [ts.SyntaxKind.AsExpression]: 'TSAsExpression',
        [ts.SyntaxKind.SatisfiesExpression]: 'TSSatisfiesExpression',
        [ts.SyntaxKind.TypeAssertionExpression]: 'TSTypeAssertion',
      };
      return result(expressions[kind], { expression: project(original.expression), typeAnnotation: project(original.type) });
    }
    case ts.SyntaxKind.ImportSpecifier:
      return result('ImportSpecifier', { imported: project(original.propertyName ?? original.name), local: project(original.name) });
    case ts.SyntaxKind.NamespaceImport:
      return result('ImportNamespaceSpecifier', { local: project(original.name) });
    case ts.SyntaxKind.ConditionalExpression:
      return result('ConditionalExpression', { consequent: project(original.whenTrue), alternate: project(original.whenFalse) });
    case ts.SyntaxKind.TypeReference:
      return result('TSTypeReference', { typeName: project(original.typeName), typeArguments: original.typeArguments?.map(project) });
    case ts.SyntaxKind.IndexedAccessType:
      return result('TSIndexedAccessType', { objectType: project(original.objectType), indexType: project(original.indexType) });
    case ts.SyntaxKind.LiteralType:
      return result('TSLiteralType', { literal: project(original.literal) });
    case ts.SyntaxKind.QualifiedName:
      return result('TSQualifiedName', { right: project(original.right) });
    case ts.SyntaxKind.JsxSelfClosingElement:
    case ts.SyntaxKind.JsxOpeningElement:
      return result('JSXOpeningElement', { name: project(original.tagName), attributes: original.attributes.properties.map(project) });
    case ts.SyntaxKind.PropertyAccessExpression:
      return result('JSXMemberExpression', { object: project(original.expression), property: project(original.name) });
    case ts.SyntaxKind.JsxAttribute:
      return result('JSXAttribute', { name: project(original.name), value: project(original.initializer) });
    case ts.SyntaxKind.JsxSpreadAttribute:
      return result('JSXSpreadAttribute', { argument: project(original.expression) });
    case ts.SyntaxKind.JsxExpression:
      return result('JSXExpressionContainer', { expression: project(original.expression) });
    default:
      ts.forEachChild(original, (child) => { children.push(project(child)); });
      return result(kind === ts.SyntaxKind.SourceFile ? 'Program'
        : kind === ts.SyntaxKind.Block ? 'BlockStatement'
        : kind === ts.SyntaxKind.ModuleBlock ? 'TSModuleBlock' : ts.SyntaxKind[kind], { children });
  }
}

const requireFromTool = createRequire(import.meta.url);
const typescript = requireFromTool(requireFromTool.resolve('typescript', {
  paths: [process.cwd(), fileURLToPath(new URL('.', import.meta.url))],
}));
// TypeScript 5 provides the parser in consumer projects. Vite's parser supports the library's TypeScript 7 toolchain.
const parseSync = typeof typescript.createSourceFile === 'function'
  ? (file, source) => {
      const parsed = typescript.createSourceFile(file, source, typescript.ScriptTarget.Latest);
      return {
        program: parsed.parseDiagnostics.length ? undefined : projectTypeScriptNode(typescript, parsed, parsed),
        errors: parsed.parseDiagnostics.map((error) => ({
          labels: [{ start: error.start }],
          message: typescript.flattenDiagnosticMessageText(error.messageText, '\n'),
        })),
      };
    }
  : (await import('vite')).parseSync;

function walk(node, visit, parent) {
  if (typeof node?.type !== 'string') return;
  visit(node, parent);
  for (const child of Object.values(node)) {
    if (Array.isArray(child)) {
      for (const entry of child) walk(entry, visit, node);
    } else if (child && typeof child === 'object') {
      walk(child, visit, node);
    }
  }
}

function unwrap(node) {
  while (node && transparentExpressions.has(node.type)) node = node.expression;
  return node;
}

function stringValue(node) {
  const expression = unwrap(node);
  if (expression?.type === 'Literal' && typeof expression.value === 'string') return expression.value;
  if (expression?.type === 'TemplateLiteral' && expression.expressions.length === 0) {
    return expression.quasis[0].value.cooked;
  }
}

function propertyName(node) {
  if (node?.type !== 'Property') return undefined;
  if (!node.computed && node.key.type === 'Identifier') return node.key.name;
  return stringValue(node.key);
}

function findProperty(node, name) {
  return node.properties.find((entry) => propertyName(entry) === name);
}

function isLegacyFilterMapType(node) {
  if (node?.type !== 'TSIndexedAccessType' || node.indexType.type !== 'TSLiteralType') return false;
  return isLegacyRegistryType(node.objectType) && stringValue(node.indexType.literal) === 'filters';
}

function typeName(node) {
  if (node?.type !== 'TSTypeReference') return undefined;
  return node.typeName.type === 'TSQualifiedName' ? node.typeName.right.name : node.typeName.name;
}

function isLegacyRegistryType(node) {
  return typeName(node) === 'ListRendererRegistry';
}

function annotationOf(node) {
  return node.typeAnnotation ?? node.id?.typeAnnotation?.typeAnnotation;
}

function sourceLocation(source, position) {
  const lines = source.slice(0, position).split('\n');
  return { line: lines.length, column: lines.at(-1).length + 1 };
}

const queryControlNames = new Set([
  'AutoComplete', 'Cascader', 'Checkbox', 'ColorPicker', 'DatePicker', 'Input',
  'InputNumber', 'Mentions', 'Radio', 'RangePicker', 'Select', 'Slider',
  'TimePicker', 'Transfer', 'TreeSelect', 'input', 'select', 'textarea',
]);
const toolbarActionNames = new Set([
  'Badge', 'Button', 'Dropdown', 'Flex', 'Menu', 'PermissionButton',
  'Popconfirm', 'Segmented', 'Space', 'Tag', 'Tooltip', 'Typography',
]);
const filterControlProps = new Set([
  'allowClear', 'filterOption', 'optionFilterProp', 'showSearch', 'treeData',
]);

function astName(node) {
  return node?.type === 'Identifier' || node?.type === 'JSXIdentifier'
    ? node.name
    : undefined;
}

function jsxNameParts(node) {
  if (node?.type === 'JSXMemberExpression' || node?.type === 'MemberExpression') {
    return [...jsxNameParts(node.object), ...jsxNameParts(node.property)];
  }
  const name = astName(node);
  return name ? [name] : [];
}

function isFunctionNode(node) {
  return ['ArrowFunctionExpression', 'FunctionExpression', 'FunctionDeclaration'].includes(node?.type);
}

function findObjectValue(expression, name, variables, functions, visited = new Set()) {
  const node = unwrap(expression);
  if (!node || visited.has(node)) return undefined;
  visited.add(node);
  if (node.type === 'ObjectExpression') {
    for (const property of node.properties) {
      if (property.type === 'SpreadElement') {
        const found = findObjectValue(property.argument, name, variables, functions, visited);
        if (found) return found;
      } else if (propertyName(property) === name) {
        if (property.type === 'Property') return property.value;
      }
    }
    return undefined;
  }
  if (node.type === 'Identifier') {
    return findObjectValue(variables.get(node.name), name, variables, functions, visited);
  }
  if (node.type === 'CallExpression' && node.callee?.type === 'Identifier') {
    const target = variables.get(node.callee.name) ?? functions.get(node.callee.name);
    for (const returned of functionReturns(target)) {
      const found = findObjectValue(returned, name, variables, functions, visited);
      if (found) return found;
    }
  }
  if (isFunctionNode(node)) {
    for (const returned of functionReturns(node)) {
      const found = findObjectValue(returned, name, variables, functions, visited);
      if (found) return found;
    }
  }
  return undefined;
}

function* functionReturns(fn) {
  if (!fn) return;
  if (fn.type === 'ArrowFunctionExpression' && fn.body?.type !== 'BlockStatement') {
    yield fn.body;
    return;
  }
  const visit = function* (node, root = false) {
    if (!node || (!root && isFunctionNode(node))) return;
    if (node.type === 'ReturnStatement' && node.argument) yield node.argument;
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) {
        for (const item of child) {
          if (item && typeof item === 'object') yield* visit(item);
        }
      } else if (child && typeof child === 'object') {
        yield* visit(child);
      }
    }
  };
  yield* visit(fn.body, true);
}

function findListToolbarFilterViolations(program, source) {
  const variables = new Map();
  const functions = new Map();
  const listComponents = new Set(['ProTableSun']);
  const componentAliases = new Map();
  const namespaceImports = new Set();
  const findings = new Map();
  const activeReferences = new Set();

  walk(program, (node) => {
    if (node.type === 'VariableDeclarator' && astName(node.id)) {
      variables.set(astName(node.id), node.init);
    }
    if (node.type === 'FunctionDeclaration' && astName(node.id)) {
      functions.set(astName(node.id), node);
    }
    if (node.type === 'ImportSpecifier') {
      const importedName = astName(node.imported);
      const localName = astName(node.local);
      if (importedName === 'ProTableSun' && localName) listComponents.add(localName);
      if (importedName && localName) componentAliases.set(localName, importedName);
    }
    if (node.type === 'ImportNamespaceSpecifier' && astName(node.local)) {
      namespaceImports.add(astName(node.local));
    }
  });

  function report(node, control) {
    findings.set(node.start, {
      ...sourceLocation(source, node.start),
      message: `toolbarLeadingContent 中发现「${control}」筛选控件。标准列表筛选必须声明在 ListSchema.fields[].filter 和 ListSchema.query.fields 中；工具栏只放列表操作或非查询视图切换。`,
    });
  }

  function scanFunctionOutput(fn) {
    for (const returned of functionReturns(fn)) scanRenderable(returned);
  }

  function scanComponent(name) {
    const key = `component:${name}`;
    if (activeReferences.has(key)) return;
    const component = variables.get(name) ?? functions.get(name);
    if (!isFunctionNode(component)) return;
    activeReferences.add(key);
    scanFunctionOutput(component);
    activeReferences.delete(key);
  }

  function scanOpening(opening) {
    const parts = jsxNameParts(opening.name);
    const root = componentAliases.get(parts[0]) ?? parts[0];
    const leaf = parts.at(-1);
    const namespacedControl = parts.length > 1 && namespaceImports.has(parts[0]) && queryControlNames.has(parts[1]);
    const control = namespacedControl
      ? parts[1]
      : queryControlNames.has(root)
        ? root
        : leaf && !/(?:Outlined|Filled|TwoTone)$/.test(leaf) && !toolbarActionNames.has(root) &&
            !toolbarActionNames.has(leaf) &&
            /(?:Filter|Picker|Select|Selector|Search|Range|Date|Query|Keyword|Combobox)$/i.test(leaf)
          ? leaf
          : undefined;
    const hasFilterProp = (opening.attributes ?? []).some((attribute) =>
      attribute.type === 'JSXAttribute' && filterControlProps.has(astName(attribute.name)),
    );
    if (control || hasFilterProp) report(opening, control ?? leaf ?? 'custom control');
    if (parts.length === 1 && !toolbarActionNames.has(parts[0])) scanComponent(parts[0]);
  }

  function scanRenderable(input) {
    const node = unwrap(input);
    if (!node) return;
    if (node.type === 'Identifier') {
      const key = `variable:${node.name}`;
      if (activeReferences.has(key)) return;
      const initializer = variables.get(node.name);
      if (initializer) {
        activeReferences.add(key);
        scanRenderable(initializer);
        activeReferences.delete(key);
      } else {
        scanComponent(node.name);
      }
      return;
    }
    if (node.type === 'MemberExpression' || node.type === 'JSXMemberExpression') {
      const member = astName(node.property);
      if (member) scanRenderable(findObjectValue(node.object, member, variables, functions));
      return;
    }
    if (node.type === 'CallExpression') {
      if (node.callee?.type === 'Identifier') {
        const name = node.callee.name;
        const key = `call:${name}`;
        const target = variables.get(name) ?? functions.get(name);
        if (!activeReferences.has(key) && isFunctionNode(target)) {
          activeReferences.add(key);
          scanFunctionOutput(target);
          activeReferences.delete(key);
        }
      } else if ((node.callee?.type === 'MemberExpression' || node.callee?.type === 'JSXMemberExpression') && astName(node.callee.property) === 'map') {
        for (const argument of node.arguments ?? []) if (isFunctionNode(argument)) scanFunctionOutput(argument);
      }
      return;
    }
    if (node.type === 'JSXElement') {
      scanOpening(node.openingElement);
      for (const child of node.children ?? []) scanRenderable(child);
      return;
    }
    if (node.type === 'JSXOpeningElement') {
      scanOpening(node);
      return;
    }
    if (node.type === 'JSXFragment') {
      for (const child of node.children ?? []) scanRenderable(child);
      return;
    }
    if (node.type === 'JSXExpressionContainer') {
      scanRenderable(node.expression);
      return;
    }
    if (node.type === 'ArrayExpression') {
      for (const element of node.elements ?? []) scanRenderable(element);
      return;
    }
    if (node.type === 'ConditionalExpression') {
      scanRenderable(node.consequent);
      scanRenderable(node.alternate);
      return;
    }
    if (node.type === 'BinaryExpression' || node.type === 'LogicalExpression') {
      scanRenderable(node.left);
      scanRenderable(node.right);
      return;
    }
    if (isFunctionNode(node)) scanFunctionOutput(node);
  }

  function scanSlot(expression) {
    const node = unwrap(expression);
    if (node?.type === 'JSXExpressionContainer') {
      scanSlot(node.expression);
    } else if (node?.type === 'MemberExpression' || node?.type === 'JSXMemberExpression') {
      const member = astName(node.property);
      if (member) scanRenderable(findObjectValue(node.object, member, variables, functions));
    } else {
      scanRenderable(node);
    }
  }

  function scanPropsObject(expression) {
    const slot = findObjectValue(expression, 'toolbarLeadingContent', variables, functions);
    if (slot) scanSlot(slot);
  }

  walk(program, (node) => {
    if (node.type !== 'JSXOpeningElement') return;
    const parts = jsxNameParts(node.name);
    const isList =
      (parts.length === 1 && listComponents.has(parts[0])) ||
      (parts.length === 2 && namespaceImports.has(parts[0]) && parts[1] === 'ProTableSun');
    if (!isList) return;
    for (const attribute of node.attributes ?? []) {
      if (attribute.type === 'JSXAttribute' && astName(attribute.name) === 'toolbarLeadingContent') {
        scanSlot(attribute.value);
      }
      if (attribute.type === 'JSXSpreadAttribute') scanPropsObject(attribute.argument);
    }
  });

  return [...findings.entries()].sort(([left], [right]) => left - right).map(([, finding]) => finding);
}

export function findListCustomFilterViolations(file, source) {
  const { program, errors } = parseSync(file, source);
  if (errors.length) {
    return errors.map((error) => ({
      ...sourceLocation(source, error.labels[0]?.start ?? 0),
      message: `无法解析需要检查的源码。${error.message}`,
    }));
  }

  const findings = new Map();
  const parents = new Map();
  const bindings = new Map();
  const listComponents = new Set(['ProTableSun']);

  function report(node, message) {
    findings.set(node.start, { ...sourceLocation(source, node.start), message });
  }

  function containingScope(node) {
    for (let current = parents.get(node); current; current = parents.get(current)) {
      if (scopeNodes.has(current.type)) return current;
    }
  }

  walk(program, (node, parent) => {
    parents.set(node, parent);
    if ((node.type === 'VariableDeclarator' || node.type === 'FunctionDeclaration') && node.id?.type === 'Identifier') {
      const scope = containingScope(node);
      const names = bindings.get(scope) ?? new Map();
      names.set(node.id.name, node.type === 'FunctionDeclaration' ? node : node.init);
      bindings.set(scope, names);
    }
    if (node.type === 'ImportSpecifier' && node.imported.name === 'ProTableSun') {
      listComponents.add(node.local.name);
    }
  });

  function resolveLocal(node) {
    for (let scope = containingScope(node); scope; scope = containingScope(scope)) {
      const declarations = bindings.get(scope);
      if (declarations?.has(node.name)) return declarations.get(node.name);
    }
  }

  function forMatchingProperty(value, name, visit, visited = new Set()) {
    const node = unwrap(value);
    if (!node || visited.has(node)) return;
    visited.add(node);
    if (node.type === 'Identifier') forMatchingProperty(resolveLocal(node), name, visit, visited);
    if (node.type === 'ConditionalExpression') {
      forMatchingProperty(node.consequent, name, visit, visited);
      forMatchingProperty(node.alternate, name, visit, visited);
    }
    if (node.type === 'LogicalExpression' || node.type === 'BinaryExpression') {
      if (['||', '??', 'BarBarToken', 'QuestionQuestionToken'].includes(node.operator)) {
        forMatchingProperty(node.left, name, visit, visited);
        forMatchingProperty(node.right, name, visit, visited);
      } else if (['&&', 'AmpersandAmpersandToken'].includes(node.operator)) {
        forMatchingProperty(node.right, name, visit, visited);
      }
    }
    if (node.type === 'CallExpression') {
      const target = jsxNameParts(node.callee).at(-1) === 'useMemo' ? node.arguments[0] : node.callee;
      const fn = unwrap(target?.type === 'Identifier' ? resolveLocal(target) : target);
      if (isFunctionNode(fn)) {
        for (const returned of functionReturns(fn)) forMatchingProperty(returned, name, visit, visited);
      }
    }
    if (node.type !== 'ObjectExpression') return;
    for (const property of node.properties) {
      if (property.type === 'SpreadElement') forMatchingProperty(property.argument, name, visit, visited);
      if (propertyName(property) === name) visit(property);
    }
  }

  function checkRegistry(value) {
    forMatchingProperty(value, 'filters', (property) => {
      report(property, '请用 createListCustomFilter 绑定筛选 renderer，并移除列表的 renderers.filters 配置。');
    });
  }

  function checkListQuery(value) {
    forMatchingProperty(value, 'applyMode', (property) => {
      report(property, 'ListSchema.query.applyMode 已移除，请删除该配置。快捷筛选自动生效，高级筛选在抽屉中点击“应用”后生效。');
    });
  }

  function checkListSchema(value) {
    forMatchingProperty(value, 'query', (property) => checkListQuery(property.value));
  }

  function checkTypedListFilter(value, type) {
    // A list type nested in an unrelated record does not make that record a list.
    while (typeWrappers.has(typeName(type))) {
      const args = type.typeArguments ?? type.typeParameters;
      type = (args?.params ?? args)?.[0];
    }
    if (listSchemaTypes.has(typeName(type))) checkListSchema(value);
    if (
      typeName(type) === 'FilterFormSchema' ||
      (type?.type === 'TSIndexedAccessType' && listSchemaTypes.has(typeName(type.objectType)) && stringValue(type.indexType.literal) === 'query')
    ) checkListQuery(value);
  }

  function checkListProps(value) {
    forMatchingProperty(value, 'schema', (property) => checkListSchema(property.value));
    forMatchingProperty(value, 'renderers', (property) => checkRegistry(property.value));
  }

  function belongsToForm(node) {
    if (findProperty(node, 'name')) return true;
    for (let current = parents.get(node); current; current = parents.get(current)) {
      const annotation = annotationOf(current);
      if (!annotation) continue;
      let formType = false;
      walk(annotation, (type) => { formType ||= formSchemaTypes.has(typeName(type)); });
      if (formType) return true;
    }
    return false;
  }

  walk(program, (node, parent) => {
    if (node.type === 'ObjectExpression') {
      let owner = parent;
      while (transparentExpressions.has(owner?.type)) owner = parents.get(owner);
      const key = findProperty(node, 'rendererKey');
      const control = findProperty(node, 'control');
      const isListFilter = propertyName(owner) === 'filter';
      const isCustomControl = stringValue(control?.value) === 'custom';
      if (
        (isListFilter && (key || isCustomControl || findProperty(node, 'rendererProps'))) ||
        (isCustomControl && key && !belongsToForm(node))
      ) {
        report(key ?? control ?? node, '列表自定义筛选须通过 createListCustomFilter 绑定已登记的 renderer 和 props。');
      }
    }
    if (node.type === 'JSXOpeningElement') {
      const componentName = node.name.type === 'JSXMemberExpression' ? node.name.property.name : node.name.name;
      if (listComponents.has(componentName)) {
        for (const attribute of node.attributes) {
          if (attribute.type === 'JSXSpreadAttribute') checkListProps(attribute.argument);
          if (attribute.type === 'JSXAttribute' && attribute.value?.type === 'JSXExpressionContainer') {
            if (attribute.name.name === 'schema') checkListSchema(attribute.value.expression);
            if (attribute.name.name === 'renderers') checkRegistry(attribute.value.expression);
          }
        }
      }
    }
    if (node.type === 'VariableDeclarator' || transparentExpressions.has(node.type)) {
      const annotation = annotationOf(node);
      const value = node.init ?? node.expression;
      if (annotation && value) {
        checkTypedListFilter(value, annotation);
        walk(annotation, (type, owner) => {
          if (isLegacyFilterMapType(type)) {
            report(value, '请将筛选 renderer 声明为 ListFilterRendererRegistry，并在字段调用 createListCustomFilter。');
          } else if (isLegacyRegistryType(type) && owner?.type !== 'TSIndexedAccessType') {
            checkRegistry(value);
          } else if (typeName(type) === 'ProTableSunProps') {
            checkListProps(value);
          }
        });
      }
    }
  });

  return [
    ...[...findings.entries()].sort(([left], [right]) => left - right).map(([, finding]) => finding),
    ...findListToolbarFilterViolations(program, source),
  ];
}

function* sourceFiles(path) {
  if (statSync(path).isFile()) {
    if (sourceExtension.test(path) && !path.endsWith('.d.ts')) yield path;
    return;
  }
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || skippedDirectories.has(entry.name) || entry.isSymbolicLink()) continue;
    if (entry.isDirectory() || entry.isFile()) yield* sourceFiles(join(path, entry.name));
  }
}

if (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  const paths = process.argv.slice(2);
  if (paths.length === 0) {
    console.error('用法: node tooling/check-list-custom-filters.mjs <源码目录或文件> [...]');
    process.exitCode = 2;
  } else {
    const files = new Set(paths.flatMap((path) => [...sourceFiles(resolve(path))]));
    if (files.size === 0) {
      console.error('指定位置没有可检查的 TypeScript 或 JavaScript 文件。');
      process.exitCode = 2;
    } else {
      for (const file of files) {
        const name = relative(process.cwd(), file);
        for (const { line, column, message } of findListCustomFilterViolations(name, readFileSync(file, 'utf8'))) {
          console.error(`${name}:${line}:${column} ${message}`);
          process.exitCode = 1;
        }
      }
      if (!process.exitCode) console.log(`已检查 ${files.size} 个文件中的列表自定义筛选绑定。`);
    }
  }
}
