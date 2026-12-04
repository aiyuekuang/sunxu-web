/** A widened or optional dictionary cannot prove that a renderer is registered. */
export type RegisteredRendererKey<Registry> = string extends keyof Registry
  ? never
  : Extract<{
      [Key in keyof Registry]-?: undefined extends Registry[Key] ? never : Key;
    }[keyof Registry], string>;
