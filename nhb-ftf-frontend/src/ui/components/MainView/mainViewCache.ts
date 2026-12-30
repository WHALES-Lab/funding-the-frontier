import { GrantSelection } from '../../../types/grantSelection';
import { InteractionTypes } from '../../../types/data';

/**
 * In-memory cache of main view results, keyed by exactly what the backend request depends on
 * (field_level_dict + query_id), so a cached result equals a new computation. Cleared on reload; keeps MAX_ENTRIES.
 */

const MAX_ENTRIES = 4;

export const mainViewCacheKey = (
  fieldLevelRange: InteractionTypes.UIParamFieldLevelRangeDict,
  grantSelection: GrantSelection,
): string => {
  // Topic levels: sorted keys so that the key does not depend on the property order
  const levels = Object.keys(fieldLevelRange).sort().map((k) => `${k}:${(fieldLevelRange[k] || []).join(',')}`).join(';');
  return `${levels}|${grantSelection.query_id}`;
};

export class MainViewCache<T> {
  private entries = new Map<string, T>();

  get(key: string): T | undefined {
    const value = this.entries.get(key);
    if (value !== undefined) {
      // Most recently used goes last
      this.entries.delete(key);
      this.entries.set(key, value);
    }
    return value;
  }

  set(key: string, value: T) {
    this.entries.delete(key);
    this.entries.set(key, value);
    while (this.entries.size > MAX_ENTRIES) {
      const oldestKey = this.entries.keys().next().value as string;
      this.entries.delete(oldestKey);
    }
  }

  get size(): number {
    return this.entries.size;
  }
}
