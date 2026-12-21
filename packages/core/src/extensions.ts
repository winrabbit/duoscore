/**
 * Extension data specification (`Score.extensions`, `Track.extensions`, `Note.extensions`).
 *
 * Keys are globally unique extension namespaces (for example `studio` or
 * `com.example.studio`). Values are versioned records with JSON-only payloads so
 * the base package can validate, clone, serialize and preserve data it does not
 * understand without owning the feature semantics.
 */

export type JsonPrimitive = string | number | boolean | null;
export type JsonArray = JsonValue[];
export type JsonObject = { [key: string]: JsonValue };
export type JsonValue = JsonPrimitive | JsonObject | JsonArray;

export interface ExtensionRecord<T extends JsonValue = JsonValue> {
  /** Extension-owned schema version (string or finite number). */
  version: string | number;
  /** Extension-owned JSON payload. */
  data: T;
  /** Optional JSON metadata (not interpreted by the base package). */
  meta?: JsonObject;
}

export type ExtensionMap = Record<string, ExtensionRecord>;

/** Any object that may carry extension namespaces (Score, Track, Note). */
export interface ExtensionHost {
  extensions?: ExtensionMap;
}

/** Lowercase identifier with dot/dash/underscore separators, max 64 characters. */
export const EXTENSION_NAMESPACE_PATTERN = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/;
const EXTENSION_NAMESPACE_MAX_LENGTH = 64;

export class ExtensionFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExtensionFormatError';
  }
}

export function isValidExtensionNamespace(namespace: string): boolean {
  return (
    typeof namespace === 'string' &&
    namespace.length <= EXTENSION_NAMESPACE_MAX_LENGTH &&
    EXTENSION_NAMESPACE_PATTERN.test(namespace)
  );
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function validateJsonValue(value: unknown, path: string, seen: Set<unknown>): JsonValue {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new ExtensionFormatError(`${path} must be a finite number`);
    return value;
  }
  if (typeof value !== 'object') {
    throw new ExtensionFormatError(`${path} must be JSON-serializable (no undefined, functions or symbols)`);
  }
  if (seen.has(value)) throw new ExtensionFormatError(`${path} contains a circular reference`);
  seen.add(value);
  try {
    if (Array.isArray(value)) {
      return value.map((item, index) => validateJsonValue(item, `${path}[${index}]`, seen));
    }
    if (!isPlainObject(value)) {
      throw new ExtensionFormatError(`${path} must contain only plain objects, arrays and JSON primitives`);
    }
    const result: JsonObject = {};
    for (const [key, entry] of Object.entries(value)) {
      if (entry === undefined) continue;
      result[key] = validateJsonValue(entry, `${path}.${key}`, seen);
    }
    return result;
  } finally {
    seen.delete(value);
  }
}

export function validateJson<T extends JsonValue>(value: unknown, path = 'value'): T {
  return validateJsonValue(value, path, new Set()) as T;
}

export function validateExtensionRecord(value: unknown, path = 'extension'): ExtensionRecord {
  if (!isPlainObject(value)) throw new ExtensionFormatError(`${path} must be an object`);
  const allowed = new Set(['version', 'data', 'meta']);
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) throw new ExtensionFormatError(`${path}.${key} is not supported`);
  }
  const version = value.version;
  if (typeof version === 'number') {
    if (!Number.isFinite(version)) throw new ExtensionFormatError(`${path}.version must be a finite number`);
  } else if (typeof version !== 'string' || version.trim().length === 0) {
    throw new ExtensionFormatError(`${path}.version must be a non-empty string or a finite number`);
  }
  if (!Object.prototype.hasOwnProperty.call(value, 'data')) {
    throw new ExtensionFormatError(`${path}.data is required`);
  }
  const record: ExtensionRecord = {
    version,
    data: validateJson(value.data, `${path}.data`),
  };
  if (value.meta !== undefined) {
    if (!isPlainObject(value.meta)) throw new ExtensionFormatError(`${path}.meta must be a JSON object`);
    record.meta = validateJson(value.meta, `${path}.meta`) as JsonObject;
  }
  return record;
}

/** Validate a namespace map; returns undefined when the input is undefined. */
export function validateExtensionMap(value: unknown, path = 'extensions'): ExtensionMap | undefined {
  if (value === undefined) return undefined;
  if (!isPlainObject(value)) {
    throw new ExtensionFormatError(`${path} must be an object mapping extension namespaces to records`);
  }
  const result: ExtensionMap = {};
  for (const [namespace, record] of Object.entries(value)) {
    if (!isValidExtensionNamespace(namespace)) {
      throw new ExtensionFormatError(
        `${path} namespace "${namespace}" is invalid (use lowercase letters, digits and . _ - separators, e.g. "studio" or "com.example.studio")`,
      );
    }
    result[namespace] = validateExtensionRecord(record, `${path}.${namespace}`);
  }
  return result;
}

export function cloneJson<T extends JsonValue>(value: T): T {
  return validateJson(value);
}

export function cloneExtensionRecord<T extends JsonValue>(record: ExtensionRecord<T>): ExtensionRecord<T> {
  return validateExtensionRecord(record) as ExtensionRecord<T>;
}

export function cloneExtensionMap(map: ExtensionMap | undefined): ExtensionMap | undefined {
  if (map === undefined) return undefined;
  const result: ExtensionMap = {};
  for (const [namespace, record] of Object.entries(map)) {
    result[namespace] = cloneExtensionRecord(record);
  }
  return result;
}

/** Read a cloned extension record for a namespace, or undefined when absent. */
export function getExtensionRecord<T extends JsonValue = JsonValue>(
  host: ExtensionHost | null | undefined,
  namespace: string,
): ExtensionRecord<T> | undefined {
  const record = host?.extensions?.[namespace];
  if (!record) return undefined;
  return cloneExtensionRecord(record) as ExtensionRecord<T>;
}

/** Read a cloned extension payload for a namespace, or undefined when absent. */
export function getExtensionData<T extends JsonValue = JsonValue>(
  host: ExtensionHost | null | undefined,
  namespace: string,
): T | undefined {
  const record = host?.extensions?.[namespace];
  if (!record) return undefined;
  return cloneJson(record.data) as T;
}

/** Write a validated, cloned extension record into a Score / Track / Note. */
export function setExtension<T extends JsonValue>(
  host: ExtensionHost,
  namespace: string,
  version: string | number,
  data: T,
  meta?: JsonObject,
): ExtensionRecord<T> {
  if (!isValidExtensionNamespace(namespace)) {
    throw new ExtensionFormatError(`Invalid extension namespace "${namespace}"`);
  }
  const candidate: Record<string, unknown> = { version, data };
  if (meta !== undefined) candidate.meta = meta;
  const record = validateExtensionRecord(candidate, `extensions.${namespace}`) as ExtensionRecord<T>;
  if (!host.extensions) host.extensions = {};
  host.extensions[namespace] = record;
  return cloneExtensionRecord(record);
}

/** Remove a namespace from a host object; returns true when something was removed. */
export function deleteExtension(host: ExtensionHost, namespace: string): boolean {
  if (!host.extensions || !(namespace in host.extensions)) return false;
  delete host.extensions[namespace];
  if (Object.keys(host.extensions).length === 0) delete host.extensions;
  return true;
}

export function listExtensionNamespaces(host: ExtensionHost | null | undefined): string[] {
  return host?.extensions ? Object.keys(host.extensions) : [];
}
