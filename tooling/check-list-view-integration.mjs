#!/usr/bin/env node
import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const requireFromTool = createRequire(import.meta.url);
const ts = requireFromTool(requireFromTool.resolve('typescript', { paths: [process.cwd(), ...requireFromTool.resolve.paths('typescript')] }));
const parseEstree = typeof ts.createSourceFile === 'function' ? undefined : (await import('vite')).parseSync;

function findEstreeViolations(file, source) {
  const { program, errors } = parseEstree(file, source);
  if (errors.length || !program) throw new Error(`无法解析 ${file}`);
  const bindings = new Map();
  const variables = new Map();
  const findings = [];
  function walk(node, visit) {
    if (!node || typeof node.type !== 'string') return;
    visit(node);
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach((child) => walk(child, visit));
      else if (value && typeof value === 'object') walk(value, visit);
    }
  }
  const nameOf = (node) => node?.name ?? (node?.type === 'JSXMemberExpression' ? `${nameOf(node.object)}.${nameOf(node.property)}` : '');
  walk(program, (node) => {
    if (node.type === 'ImportDeclaration') {
      for (const item of node.specifiers) if (item.type === 'ImportSpecifier') bindings.set(item.local.name, item.imported.name);
    }
    if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier' && node.init) variables.set(node.id.name, node.init);
  });
  function inspect(root, seen = new Set()) {
    walk(root, (node) => {
      if (node.type === 'JSXOpeningElement') {
        const name = nameOf(node.name);
        if (/(?:SavedViewBar|DocumentViewBar)$/.test(bindings.get(name) ?? name)) {
          const prefix = source.slice(0, node.start).split('\n');
          findings.push({ line: prefix.length, column: prefix.at(-1).length + 1 });
        }
      }
      if (node.type === 'Identifier' && variables.has(node.name) && !seen.has(node.name)) {
        seen.add(node.name);
        inspect(variables.get(node.name), seen);
      }
    });
  }
  walk(program, (node) => {
    if (node.type !== 'JSXOpeningElement') return;
    const name = nameOf(node.name);
    if ((bindings.get(name) ?? name) !== 'ProTableSun') return;
    for (const attribute of node.attributes) {
      if (attribute.type === 'JSXAttribute' && ['pageToolbar', 'toolbarLeadingContent'].includes(attribute.name.name)) inspect(attribute.value);
    }
  });
  return findings;
}

/** Check standard list view bars placed in page or toolbar slots. */
export function findListViewIntegrationViolations(file, source) {
  if (parseEstree) return findEstreeViolations(file, source);
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const bindings = new Map();
  const variables = new Map();
  for (const statement of tree.statements) {
    if (ts.isImportDeclaration(statement)) {
      const named = statement.importClause?.namedBindings;
      if (named && ts.isNamedImports(named)) {
        for (const item of named.elements) bindings.set(item.name.text, (item.propertyName ?? item.name).text);
      }
    }
  }
  function collect(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      variables.set(node.name.text, node.initializer);
    }
    ts.forEachChild(node, collect);
  }
  collect(tree);
  const findings = [];
  const isName = (name, expected) => (bindings.get(name) ?? name) === expected;
  function inspectSlot(node, seen = new Set()) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const name = node.tagName.getText(tree);
      if (/(?:SavedViewBar|DocumentViewBar)$/.test(bindings.get(name) ?? name)) {
        const position = tree.getLineAndCharacterOfPosition(node.getStart(tree));
        findings.push({ line: position.line + 1, column: position.character + 1 });
      }
    }
    if (ts.isIdentifier(node) && variables.has(node.text) && !seen.has(node.text)) {
      seen.add(node.text);
      inspectSlot(variables.get(node.text), seen);
    }
    ts.forEachChild(node, (child) => inspectSlot(child, seen));
  }
  function visit(node) {
    if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && isName(node.tagName.getText(tree), 'ProTableSun')) {
      for (const attribute of node.attributes.properties) {
        if (ts.isJsxAttribute(attribute) && ['pageToolbar', 'toolbarLeadingContent'].includes(attribute.name.getText(tree)) && attribute.initializer) {
          inspectSlot(attribute.initializer);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return findings;
}

function* sourceFiles(path) {
  if (statSync(path).isFile()) {
    if (/\.[jt]sx?$/.test(path) && !path.endsWith('.d.ts')) yield path;
    return;
  }
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || ['node_modules', 'dist', 'coverage'].includes(entry.name) || entry.isSymbolicLink()) continue;
    if (entry.isDirectory() || entry.isFile()) yield* sourceFiles(join(path, entry.name));
  }
}

if (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  const paths = process.argv.slice(2);
  if (!paths.length) {
    console.error('用法: check-list-view-integration <源码目录或文件> [...]');
    process.exitCode = 2;
  } else {
    const files = new Set(paths.flatMap((path) => [...sourceFiles(resolve(path))]));
    for (const file of files) {
      for (const { line, column } of findListViewIntegrationViolations(file, readFileSync(file, 'utf8'))) {
        console.error(`${relative(process.cwd(), file)}:${line}:${column} 标准列表视图须通过 schema.views 和 viewController 接入。`);
        process.exitCode = 1;
      }
    }
    if (!process.exitCode) console.log(`已检查 ${files.size} 个文件中的列表视图接入。`);
  }
}
