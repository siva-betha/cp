import type { z } from "zod";

/** Upgrades stored state by exactly one version. */
export type Migration = (state: unknown) => unknown;

/**
 * Keyed by the version a migration upgrades FROM: `{ 1: fn }` turns version 1
 * data into version 2 data.
 */
export type Migrations = Readonly<Record<number, Migration>>;

/** What is written to storage. */
export interface VersionedEnvelope<T> {
  version: number;
  state: T;
}

export interface VersionedOptions<T> {
  /** The current version. A non-negative integer; raise it by one per breaking change. */
  version: number;
  /** Validates the state at the current version. */
  schema: z.ZodType<T>;
  migrations?: Migrations;
}

export interface Versioned<T> {
  readonly version: number;
  /** Stored envelope in, valid current state out. Null for anything else. Never throws. */
  read: (raw: unknown) => T | null;
  /** Like `read`, starting from the JSON text held in storage. Never throws. */
  parse: (text: string | null | undefined) => T | null;
  wrap: (state: T) => VersionedEnvelope<T>;
  /** JSON text of the envelope, or null when the state cannot be serialized. */
  stringify: (state: T) => string | null;
}

function isVersion(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isEnvelope(raw: unknown): raw is VersionedEnvelope<unknown> {
  return (
    typeof raw === "object" &&
    raw !== null &&
    !Array.isArray(raw) &&
    "state" in raw &&
    "version" in raw &&
    isVersion(raw.version)
  );
}

/**
 * Describes one persisted shape: its current version, its schema, and how to
 * bring older data forward. Stored data is outside input, so `read` trusts
 * none of it: whatever cannot be brought to the current version and pass the
 * schema is dropped, and the caller falls back to its defaults.
 */
export function defineVersioned<T>(options: VersionedOptions<T>): Versioned<T> {
  const { version, schema } = options;
  const migrations = options.migrations ?? {};

  if (!isVersion(version)) {
    throw new RangeError(
      `Storage version must be a non-negative integer, got ${String(version)}.`,
    );
  }

  function read(raw: unknown): T | null {
    if (!isEnvelope(raw)) return null;
    // Data written by a newer release of the app. This code cannot know what
    // changed, so it does not guess.
    if (raw.version > version) return null;

    let state = raw.state;
    try {
      for (let from = raw.version; from < version; from += 1) {
        // Own-property check: a version number must not resolve to something
        // inherited from Object.prototype.
        const migrate = Object.hasOwn(migrations, from)
          ? migrations[from]
          : undefined;
        if (typeof migrate !== "function") return null;
        state = migrate(state);
      }
      const result = schema.safeParse(state);
      return result.success ? result.data : null;
    } catch {
      // A migration, a schema refinement or a transform threw on data it did
      // not expect.
      return null;
    }
  }

  function parse(text: string | null | undefined): T | null {
    if (typeof text !== "string") return null;
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return null;
    }
    return read(raw);
  }

  function wrap(state: T): VersionedEnvelope<T> {
    return { version, state };
  }

  function stringify(state: T): string | null {
    try {
      return JSON.stringify(wrap(state));
    } catch {
      // Circular structure or a BigInt.
      return null;
    }
  }

  return { version, read, parse, wrap, stringify };
}
