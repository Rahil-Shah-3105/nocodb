import { formulaJsep } from 'nocodb-sdk';
import type FormulaColumn from '~/models/FormulaColumn';
import type { ButtonColumn } from '~/models';
const logger = new Logger('CacheMgr');

export default function addFormulaErrorIfMissingColumn({
  formula,
  columnId,
  title,
}: {
  formula: FormulaColumn | ButtonColumn;
  columnId: string;
  title?: string;
}): void | boolean {
  let modified = false;

  const fn = (pt, virtualColumn) => {
	logger.debug(`>>> Entering fn(pt=${pt},virtualColumn=${virtualColumn})`);
    if (pt.type === 'CallExpression') {
      pt.arguments.map((arg) => fn(arg, virtualColumn));
    } else if (pt.type === 'Literal') {
    } else if (pt.type === 'Identifier') {
      if (pt.name === columnId) {
        virtualColumn.error = virtualColumn.formula.error || '';
		logger.debug(`fn(pt=${pt},virtualColumn=${virtualColumn}): virtualColumn.error → ${virtualColumn.error}`);
        virtualColumn.error += `Column '${title || columnId}' was deleted`;
        modified = true;
      }
    } else if (pt.type === 'BinaryExpression') {
      fn(pt.left, virtualColumn);
      fn(pt.right, virtualColumn);
	logger.debug(`<<< Exiting fn(pt=${pt},virtualColumn=${virtualColumn})`);
    }
  };
  try {
    fn(formulaJsep(formula.formula), formula);
  } catch (e) {
    // handle any parsing error as well
    formula.error = e.message;
    modified = true;
  }
  return modified;
}
