import catalog from '../../tooling/eslint-plugin-sunxu-web/component-catalog.json' with { type: 'json' };

export const componentLayers = {
  atomic: '原子组件',
  composite: '通用复合组件',
  business: '业务复合组件',
  upstream: '上游直通组件',
};

export interface ComponentCatalogEntry {
  name: string;
  source: string;
  layer: keyof typeof componentLayers;
  summary: string;
  schema?: string;
  demo?: string;
  pages?: readonly string[];
  features?: readonly string[];
}

const componentCatalog = catalog as readonly ComponentCatalogEntry[];

export function searchComponentCatalog(search: string) {
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);

  return componentCatalog.filter((entry) => {
    const keywords = [
      entry.name,
      entry.source,
      componentLayers[entry.layer],
      entry.summary,
      entry.schema,
      ...(entry.pages ?? []).map((role) => `@sunxu-page ${role}`),
      ...(entry.features ?? []).map((role) => `@sunxu-use ${role}`),
    ].join(' ').toLowerCase();

    return terms.every((term) => keywords.includes(term));
  });
}
