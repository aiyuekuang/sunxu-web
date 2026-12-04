import type { ReactNode } from 'react';
import type {
  ListFieldFilterOptions,
  ListFilterRendererContext,
} from '../listSchema.types';

/** Use `satisfies` so the registry keeps its literal keys and each callback's props type. */
export type ListFilterRendererRegistry = Readonly<
  Record<string, (context: ListFilterRendererContext, props: never) => ReactNode>
>;

type RendererArgs<Renderer> =
  Renderer extends (...args: infer Args) => ReactNode ? Args : never;
type RendererProps<Renderer> = NonNullable<RendererArgs<Renderer>[1]>;

type RendererSettings<Renderer, Props = RendererProps<Renderer>> =
  '1' extends keyof RendererArgs<Renderer>
    ? {} extends Props
      ? { rendererProps?: Props }
      : RendererArgs<Renderer> extends [unknown, unknown, ...unknown[]]
        ? { rendererProps: Props }
        : { rendererProps?: Props }
    : { rendererProps?: never };

// The enclosing ListSchema checks value codecs and predicates against its actual values.
type FilterOptions = ListFieldFilterOptions<any, any>;
type RegistryKey<Registry> = string extends keyof Registry
  ? never
  : Exclude<Extract<keyof Registry, string>, ''>;

export type ListCustomFilterConfig<Registry extends ListFilterRendererRegistry> =
  FilterOptions & {
    [Key in RegistryKey<Registry>]: {
      rendererKey: Key;
    } & RendererSettings<Registry[Key]>;
  }[RegistryKey<Registry>];

type PropsKeys<Props> = Props extends object ? keyof Props : never;

const registeredFilter = Symbol('listCustomFilter');

type BoundRenderer = (context: ListFilterRendererContext) => ReactNode;

export type RegisteredListFilter = {
  control: 'custom';
  rendererKey: string;
  [registeredFilter]: { key: string; renderer?: BoundRenderer };
};

/** Binds the checked configuration and the renderer used by ProTableSun together. */
export function createListCustomFilter<
  const Registry extends ListFilterRendererRegistry,
  const Key extends RegistryKey<NoInfer<Registry>>,
  const Options extends FilterOptions & { rendererKey: string },
  Props extends RendererProps<NoInfer<Registry>[Key]>,
>(
  registry: Registry,
  config: Options &
    { rendererKey: Key; rendererProps?: Props } &
    RendererSettings<NoInfer<Registry>[Key]> &
    Record<Exclude<keyof Options, keyof FilterOptions | 'rendererKey' | 'rendererProps'>, never> &
    { rendererProps?: Record<Exclude<keyof Props, PropsKeys<RendererProps<Registry[Key]>>>, never> },
): Omit<Options, 'rendererProps'> & RegisteredListFilter & { rendererKey: Key } {
  const { rendererProps, ...settings } = config;
  const key = settings.rendererKey;
  const renderer = Object.hasOwn(registry, key) ? registry[key] : undefined;
  const boundRenderer: BoundRenderer | undefined =
    typeof renderer === 'function'
      ? (context) => renderer(context, (rendererProps ?? {}) as never)
      : undefined;
  return {
    ...settings,
    control: 'custom',
    rendererKey: key,
    [registeredFilter]: { key, renderer: boundRenderer },
  };
}

export function getListCustomFilterRenderer(
  filter: { rendererKey?: string; [registeredFilter]?: RegisteredListFilter[typeof registeredFilter] },
) {
  const binding = filter[registeredFilter];
  return binding && binding.key === filter.rendererKey ? binding.renderer : undefined;
}
