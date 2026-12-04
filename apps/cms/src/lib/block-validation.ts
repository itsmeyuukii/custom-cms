// Block data validation (docs/BLOCK_VALIDATION_PLAN.md, SECURITY_REVIEW
// #3). Since docs/TYPED_CONFIG_PLAN.md phase 2 a block's fields live in
// code (src/components/blocks/*.config.ts), so this needs no database
// lookup: the checks themselves are in src/fields/validation.ts, shared
// with collection `blocks` fields.

import {
  blockConfigs,
  isBlockKey,
  type BlockKey,
} from "@/components/blocks/configs";
import { validateBlockData } from "@/fields/validation";
import { UserError } from "@/lib/form-errors";

export {
  MAX_BLOCK_DATA_BYTES,
  validateBlockData,
  type BlockValidationResult,
} from "@/fields/validation";

/**
 * Validates `data` for the block `key` and returns the key, narrowed.
 * Throws a readable UserError for an unknown block or invalid data, so
 * server actions can call it right before writing.
 */
export function assertValidBlock(key: string, data: unknown): BlockKey {
  if (!isBlockKey(key)) throw new UserError(`Unknown component "${key}"`);

  const result = validateBlockData(blockConfigs[key], data);
  if (!result.ok) {
    throw new UserError(`Invalid data for "${key}": ${result.message}`);
  }
  return key;
}
