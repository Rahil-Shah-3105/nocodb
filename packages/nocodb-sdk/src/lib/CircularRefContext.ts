import logger from "../utils/logger.js";
import { arrFlatMap } from './arrayHelpers';
import { NcErrorBase } from './error-handler';

type CircularRefType = {
  id: string;
  title: string;
  table?: string;
};
type CircularRefMapType = Map<string, CircularRefType>;

export class CircularRefContext {
  private constructor(existing?: CircularRefMapType) {
	logger.debug(`>>> Entering constructor(existing=${existing})`);
    if (existing?.size > 0) {
      this.refs = new Map<string, CircularRefType>(existing);
	logger.debug(`<<< Exiting constructor(existing=${existing})`);
    }
  }

  refs: CircularRefMapType = new Map<string, CircularRefType>();
  static make(...existingArr: (CircularRefMapType | CircularRefContext)[]) {
	logger.debug(`>>> Entering make(existingArr=${existingArr})`);
    const existingRefs: CircularRefMapType[] = [];
    for (const existing of existingArr) {
      if (
        existing &&
        !(existing instanceof CircularRefContext) &&
        !(existing instanceof Map)
      ) {
        continue;
      }
      existingRefs.push(
        existing instanceof CircularRefContext ? existing.refs : existing
      );
    }

    // make immutable
    const result = new CircularRefContext(
      new Map(arrFlatMap(existingRefs.map((k) => [...k])))
    );
	logger.debug(`make(existingArr=${existingArr}): result → ${result}`);
    return result;
  }

  add(ref: CircularRefType) {
	logger.debug(`>>> Entering add(ref=${ref})`);
    if (!ref) {
      return;
    }
    if (this.refs.has(ref.id)) {
      const [_root_id, root] = this.refs.entries().next().value;
      new NcErrorBase().formulaCircularRefError(
        `Detected circular ref for column '${this.formatRef(
          ref
        )}', when evaluate column '${this.formatRef(root)}'`
      );
    }
    this.refs.set(ref.id, ref);
	logger.debug(`<<< Exiting add(ref=${ref})`);
  }

  cloneAndAdd(ref: CircularRefType) {
	logger.debug(`>>> Entering cloneAndAdd(ref=${ref})`);
    const result = CircularRefContext.make(this);
    result.add(ref);
	logger.debug(`cloneAndAdd(ref=${ref}): result → ${result}`);
	logger.debug(`<<< Exiting cloneAndAdd(ref=${ref})`);
    return result;
  }

  formatRef(ref) {
	logger.debug(`>>> Entering formatRef(ref=${ref})`);
	logger.debug(`<<< Exiting formatRef(ref=${ref})`);
    return `${ref.table ? ref.table + '.' : ''}${ref.title}`;
  }
}
