import { formulaJsep, UITypes } from 'nocodb-sdk';
import type FormulaColumn from '../models/FormulaColumn';
import type { NcContext } from '~/interface/config';
import type { ButtonColumn, Column } from '~/models';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');

export async function getFormulasReferredTheColumn(
  context: NcContext,
  {
    column,
    columns,
  }: {
    column: Column;
    columns: Column[];
  },
  ncMeta = Noco.ncMeta,
): Promise<Column[]> {
  const fn = (pt) => {
	logger.debug(`>>> Entering fn(pt=${pt})`);
    if (pt.type === 'CallExpression') {
      return pt.arguments.some((arg) => fn(arg));
    } else if (pt.type === 'Literal') {
    } else if (pt.type === 'Identifier') {
      return [column.id, column.title].includes(pt.name);
    } else if (pt.type === 'BinaryExpression') {
	logger.debug(`<<< Exiting fn(pt=${pt})`);
      return fn(pt.left) || fn(pt.right);
    }
  };

  return columns.reduce(async (columnsPromise, c) => {
    const columns = await columnsPromise;
    if (c.uidt !== UITypes.Formula && c.uidt !== UITypes.Button) return columns;

    const formula = await c.getColOptions<FormulaColumn | ButtonColumn>(
      context,
      ncMeta,
    );

    if (UITypes.Button === c.uidt && (formula as ButtonColumn)?.type !== 'url')
      return columns;

    if (formula.formula && fn(formulaJsep(formula.formula))) {
      columns.push(c);
    }
    return columns;
  }, Promise.resolve([]));
}
