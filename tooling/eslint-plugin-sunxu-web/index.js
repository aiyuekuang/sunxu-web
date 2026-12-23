import { readFileSync } from 'node:fs';

const componentCatalog = JSON.parse(
  readFileSync(new URL('./component-catalog.json', import.meta.url), 'utf8'),
);

function collectContracts(marker) {
  const contracts = Object.create(null);
  for (const { source, name, [marker]: keys = [] } of componentCatalog) {
    for (const key of keys) {
      (contracts[key] ??= []).push(Object.freeze({ source, name }));
    }
  }
  Object.values(contracts).forEach(Object.freeze);
  return Object.freeze(contracts);
}

const PAGE_CONTRACTS = collectContracts('pages');
const USE_CONTRACTS = collectContracts('features');

function isFunction(node) {
  return node?.type === 'FunctionDeclaration' || node?.type === 'FunctionExpression' ||
    node?.type === 'ArrowFunctionExpression';
}

function unwrapComponent(node) {
  if (isFunction(node)) return node;
  if (node?.type === 'CallExpression') return node.arguments.map(unwrapComponent).find(Boolean);
  return null;
}

function componentName(node) {
  if (node?.type === 'FunctionDeclaration' || node?.type === 'FunctionExpression') return node.id?.name ?? null;
  if (node?.type === 'VariableDeclarator') return node.id?.type === 'Identifier' ? node.id.name : null;
  return null;
}

function childNodes(node, visitorKeys) {
  const keys = visitorKeys?.[node.type] ?? Object.keys(node).filter((key) => key !== 'parent');
  return keys.flatMap((key) => {
    const child = node[key];
    if (Array.isArray(child)) return child.filter((value) => value && typeof value.type === 'string');
    return child && typeof child.type === 'string' ? [child] : [];
  });
}

function visitWithinFunction(node, visitorKeys, visitor, isRoot = true) {
  if (!node || typeof node.type !== 'string') return;
  if (!isRoot && isFunction(node)) return;
  visitor(node);
  for (const child of childNodes(node, visitorKeys)) visitWithinFunction(child, visitorKeys, visitor, false);
}

function hasJSX(functionNode, visitorKeys) {
  let found = false;
  visitWithinFunction(functionNode.body, visitorKeys, (node) => {
    if (node.type === 'JSXElement' || node.type === 'JSXFragment') found = true;
  });
  return found;
}

function getLeadingDoc(sourceCode, node) {
  const comments = sourceCode.getCommentsBefore(node);
  const lastComment = comments[comments.length - 1];
  if (!lastComment || lastComment.type !== 'Block' || !lastComment.value.trim().startsWith('*')) return '';
  return lastComment.value;
}

function hasTag(doc, tag) {
  return new RegExp(`@${tag}\\s+[^\\s*]+`).test(doc);
}

function exportedComponents(node, sourceCode) {
  const declaration = node.declaration;
  if (!declaration || (node.type === 'ExportNamedDeclaration' && node.exportKind === 'type')) return [];
  const visitorKeys = sourceCode.visitorKeys;

  if (node.type === 'ExportDefaultDeclaration' && declaration.type === 'Identifier') {
    const declarations = sourceCode.ast.body
      .map((statement) => statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement)
      .filter(Boolean)
      .flatMap((statement) => {
        if (statement.type === 'FunctionDeclaration' && statement.id?.name === declaration.name) return [statement];
        if (statement.type === 'VariableDeclaration') {
          return statement.declarations.filter((item) => item.id?.type === 'Identifier' && item.id.name === declaration.name);
        }
        return [];
      });
    return declarations.flatMap((item) => {
      const fn = unwrapComponent(item.type === 'VariableDeclarator' ? item.init : item);
      if (!fn || !hasJSX(fn, visitorKeys)) return [];
      return [{ name: componentName(item) ?? componentName(fn) ?? declaration.name, fn, docNode: item }];
    });
  }

  const declarations = declaration.type === 'VariableDeclaration' ? declaration.declarations : [declaration];
  return declarations.flatMap((item) => {
    const fn = unwrapComponent(item.type === 'VariableDeclarator' ? item.init : item);
    if (!fn || !hasJSX(fn, visitorKeys)) return [];
    const name = componentName(item) ?? componentName(fn) ?? 'default export';
    if (name !== 'default export' && !/^[A-Z]/.test(name)) return [];
    return [{ name, fn, docNode: node }];
  });
}

function collectReturnedRoots(expression, roots) {
  if (!expression) return;
  if (expression.type === 'JSXElement') {
    roots.push(expression.openingElement.name);
  } else if (expression.type === 'JSXFragment') {
    for (const child of expression.children ?? []) {
      if (child.type === 'JSXElement') roots.push(child.openingElement.name);
      else if (child.type === 'JSXExpressionContainer') collectReturnedRoots(child.expression, roots);
    }
  } else if (expression.type === 'ConditionalExpression') {
    collectReturnedRoots(expression.consequent, roots);
    collectReturnedRoots(expression.alternate, roots);
  } else if (expression.type === 'LogicalExpression') {
    collectReturnedRoots(expression.right, roots);
  }
}

function returnedRootNames(functionNode, visitorKeys) {
  const roots = [];
  if (functionNode.body.type !== 'BlockStatement') {
    collectReturnedRoots(functionNode.body, roots);
  } else {
    visitWithinFunction(functionNode.body, visitorKeys, (node) => {
      if (node.type === 'ReturnStatement') collectReturnedRoots(node.argument, roots);
    });
  }
  return roots.filter((name) => name?.type === 'JSXIdentifier').map((name) => name.name);
}

function componentJSXNames(functionNode, visitorKeys) {
  const names = [];
  function visit(node) {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'JSXOpeningElement' && node.name.type === 'JSXIdentifier') names.push(node.name.name);
    for (const child of childNodes(node, visitorKeys)) visit(child);
  }
  visit(functionNode.body);
  return names;
}

function hasProTableSunInsideListScreenContainer(functionNode, visitorKeys, imports) {
  let found = false;
  visitWithinFunction(functionNode.body, visitorKeys, (node) => {
    if (node.type !== 'JSXElement') return;
    const containerName = node.openingElement.name;
    if (containerName.type !== 'JSXIdentifier' || !matchesExpected(containerName.name, [{ source: 'sunxu-web', name: 'ListScreenContainer' }], imports)) return;
    visitWithinFunction(node, visitorKeys, (child) => {
      if (child.type !== 'JSXOpeningElement' && child.type !== 'JSXElement') return;
      const name = child.type === 'JSXElement' ? child.openingElement.name : child.name;
      if (name.type === 'JSXIdentifier' && matchesExpected(name.name, [{ source: 'sunxu-web', name: 'ProTableSun' }], imports)) found = true;
    });
  });
  return found;
}

function importBindings(sourceCode) {
  const bindings = new Map();
  for (const statement of sourceCode.ast.body) {
    if (statement.type !== 'ImportDeclaration') continue;
    for (const specifier of statement.specifiers) {
      if (specifier.type !== 'ImportSpecifier') continue;
      bindings.set(specifier.local.name, {
        source: statement.source.value,
        name: specifier.imported.name ?? specifier.imported.value,
      });
    }
  }
  return bindings;
}

function matchesExpected(localName, expected, imports) {
  const binding = imports.get(localName);
  return expected.some((candidate) => candidate.source === binding?.source && candidate.name === binding.name);
}

function createClassificationRule() {
  return {
    meta: {
      type: 'problem',
      docs: { description: 'Require exported React components to declare their Sunxu business scope.' },
      schema: [],
      messages: {
        missing: 'Exported React component "{{name}}" must declare @sunxu-layer atomic, composite, or business.',
        invalid: 'Component "{{name}}" must use @sunxu-layer atomic, composite, or business.',
        domain: 'Business component "{{name}}" must declare @sunxu-domain <domain>.',
        reason: 'Business component "{{name}}" must declare @sunxu-reason <reusable business task>.',
      },
    },
    create(context) {
      const sourceCode = context.sourceCode ?? context.getSourceCode();
      const inspected = new Set();
      return {
        ExportNamedDeclaration(node) { inspect(node); },
        ExportDefaultDeclaration(node) { inspect(node); },
      };

      function inspect(node) {
        for (const component of exportedComponents(node, sourceCode)) {
          const key = component.fn.range?.join(':') ?? component.name;
          if (inspected.has(key)) continue;
          inspected.add(key);
          const doc = getLeadingDoc(sourceCode, component.docNode);
          const layer = doc.match(/@sunxu-layer\s+([^\s*]+)/);
          if (layer) {
            if (!['atomic', 'composite', 'business'].includes(layer[1])) {
              context.report({ node, messageId: 'invalid', data: { name: component.name } });
            } else if (layer[1] === 'business') {
              if (!hasTag(doc, 'sunxu-domain')) context.report({ node, messageId: 'domain', data: { name: component.name } });
              if (!hasTag(doc, 'sunxu-reason')) context.report({ node, messageId: 'reason', data: { name: component.name } });
            }
            continue;
          }
          context.report({ node, messageId: 'missing', data: { name: component.name } });
        }
      }
    },
  };
}

function createPageContainerRule() {
  return {
    meta: {
      type: 'problem',
      docs: { description: 'Require each screen to use its declared Sunxu Web page container.' },
      schema: [],
      messages: {
        missingPage: 'Screen "{{name}}" must declare @sunxu-page list, form, detail, or custom.',
        invalidPage: 'Screen "{{name}}" has an unsupported @sunxu-page value "{{page}}".',
        customReason: 'A custom screen "{{name}}" must explain why standard page containers do not fit with @sunxu-reason.',
        container: 'Screen "{{name}}" is marked @sunxu-page {{page}} and must return the matching Sunxu Web container as its outer page root.',
        wrappedList: 'List screen "{{name}}" wraps ProTableSun in ListScreenContainer. ProTableSun already owns that container; return it directly and pass page title/actions with pageHeader.',
      },
    },
    create(context) {
      const sourceCode = context.sourceCode ?? context.getSourceCode();
      const imports = importBindings(sourceCode);
      const visitorKeys = sourceCode.visitorKeys;
      const inspected = new Set();
      return {
        ExportNamedDeclaration(node) { inspect(node); },
        ExportDefaultDeclaration(node) { inspect(node); },
      };

      function inspect(node) {
        for (const component of exportedComponents(node, sourceCode)) {
          const key = component.fn.range?.join(':') ?? component.name;
          if (inspected.has(key)) continue;
          inspected.add(key);
          const doc = getLeadingDoc(sourceCode, component.docNode);
          const match = doc.match(/@sunxu-page\s+([^\s*]+)/);
          if (!match) {
            context.report({ node, messageId: 'missingPage', data: { name: component.name } });
            continue;
          }
          const page = match[1];
          const expected = PAGE_CONTRACTS[page];
          if (!expected) {
            context.report({ node, messageId: 'invalidPage', data: { name: component.name, page } });
            continue;
          }
          if (page === 'custom' && !hasTag(doc, 'sunxu-reason')) {
            context.report({ node, messageId: 'customReason', data: { name: component.name } });
          }
          if (page === 'list' && hasProTableSunInsideListScreenContainer(component.fn, visitorKeys, imports)) {
            context.report({ node, messageId: 'wrappedList', data: { name: component.name } });
            continue;
          }
          const roots = returnedRootNames(component.fn, visitorKeys);
          if (!roots.some((root) => matchesExpected(root, expected, imports))) {
            context.report({ node, messageId: 'container', data: { name: component.name, page } });
          }
        }
      }
    },
  };
}

function createRequiredComponentsRule() {
  return {
    meta: {
      type: 'problem',
      docs: { description: 'Require components declared by each Sunxu Web usage feature.' },
      schema: [],
      messages: {
        unknown: 'Unsupported @sunxu-use value "{{feature}}". See the Sunxu Web component usage policy.',
        missing: 'Component "{{name}}" declares @sunxu-use {{feature}} and must use the matching shared component in its JSX.',
      },
    },
    create(context) {
      const sourceCode = context.sourceCode ?? context.getSourceCode();
      const visitorKeys = sourceCode.visitorKeys;
      const imports = importBindings(sourceCode);
      const inspected = new Set();
      return {
        ExportNamedDeclaration(node) { inspect(node); },
        ExportDefaultDeclaration(node) { inspect(node); },
      };

      function inspect(node) {
        for (const component of exportedComponents(node, sourceCode)) {
          const key = component.fn.range?.join(':') ?? component.name;
          if (inspected.has(key)) continue;
          inspected.add(key);
          const doc = getLeadingDoc(sourceCode, component.docNode);
          const features = [...doc.matchAll(/@sunxu-use\s+([^\s*]+)/g)].map((match) => match[1]);
          if (!features.length) continue;
          const names = componentJSXNames(component.fn, visitorKeys);
          for (const feature of features) {
            const expected = USE_CONTRACTS[feature];
            if (!expected) {
              context.report({ node, messageId: 'unknown', data: { feature } });
              continue;
            }
            if (!names.some((name) => matchesExpected(name, expected, imports))) {
              context.report({ node, messageId: 'missing', data: { name: component.name, feature } });
            }
          }
        }
      }
    },
  };
}

function createListViewIntegrationRule() {
  return {
    meta: {
      type: 'problem',
      docs: { description: 'Keep standard list views inside ProTableSun.' },
      schema: [],
      messages: {
        manual: 'Configure standard list views with schema.views and viewController instead of rendering a view bar in a toolbar slot.',
      },
    },
    create(context) {
      const sourceCode = context.sourceCode ?? context.getSourceCode();
      const imports = importBindings(sourceCode);
      const variables = new Map();
      const keys = sourceCode.visitorKeys;
      function collect(node) {
        if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier' && node.init) {
          variables.set(node.id.name, node.init);
        }
        for (const child of childNodes(node, keys)) collect(child);
      }
      function inspect(node, seen) {
        if (node.type === 'JSXOpeningElement' && node.name.type === 'JSXIdentifier') {
          const name = imports.get(node.name.name)?.name ?? node.name.name;
          if (/(?:SavedViewBar|DocumentViewBar)$/.test(name)) context.report({ node, messageId: 'manual' });
        }
        if (node.type === 'Identifier' && variables.has(node.name) && !seen.has(node.name)) {
          seen.add(node.name);
          inspect(variables.get(node.name), seen);
        }
        for (const child of childNodes(node, keys)) inspect(child, seen);
      }
      return {
        Program(node) { collect(node); },
        JSXOpeningElement(node) {
          if (node.name.type !== 'JSXIdentifier' ||
            !matchesExpected(node.name.name, [{ source: 'sunxu-web', name: 'ProTableSun' }], imports)) return;
          for (const attribute of node.attributes) {
            if (attribute.type === 'JSXAttribute' &&
              ['pageToolbar', 'toolbarLeadingContent'].includes(attribute.name.name) && attribute.value) {
              inspect(attribute.value, new Set());
            }
          }
        },
      };
    },
  };
}

const plugin = {
  meta: { name: 'eslint-plugin-sunxu-web', version: '0.1.0' },
  rules: {
    'component-classification': createClassificationRule(),
    'page-container': createPageContainerRule(),
    'required-components': createRequiredComponentsRule(),
    'list-view-integration': createListViewIntegrationRule(),
  },
  configs: {},
};

plugin.configs['components/recommended'] = {
  plugins: { 'sunxu-web': plugin },
  rules: {
    'sunxu-web/component-classification': 'error',
    'sunxu-web/required-components': 'error',
  },
};
plugin.configs['screens/recommended'] = {
  plugins: { 'sunxu-web': plugin },
  rules: {
    'sunxu-web/component-classification': 'error',
    'sunxu-web/page-container': 'error',
    'sunxu-web/required-components': 'error',
    'sunxu-web/list-view-integration': 'error',
  },
};

export { PAGE_CONTRACTS, USE_CONTRACTS };
export default plugin;
