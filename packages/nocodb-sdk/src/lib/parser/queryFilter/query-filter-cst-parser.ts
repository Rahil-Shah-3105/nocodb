import { InvalidFilterError } from '~/lib/error/invalid-filter.error';
import {
  parseVariableAsArray,
  parseVariableAsString,
  VariableRule,
} from '../common-cst-parser';
import type { Rule, Token } from '../common-type';
import logger from "../../../utils/logger.js";

export interface CstExpressionArguments
  extends Rule<
    {
      VARIABLE: VariableRule[];
      COMMA: Token[];
    },
    'expression_arguments'
  > {}

export interface CstMultiClause
  extends Rule<
    {
      clause: (CstAndOrClause | CstNotClause | CstParenClause)[];
    },
    'multi_clause'
  > {}
export interface CstAndOrClause
  extends Rule<
    {
      clause: CstParenClause[];
      operator: Token[];
    },
    'and_or_clause'
  > {}
export interface CstNotClause
  extends Rule<
    {
      clause: CstParenClause[];
    },
    'not_clause'
  > {}
export interface CstParenClause
  extends Rule<
    {
      clause: (CstMultiClause | CstCallExpression)[];
      PAREN_START: Token[];
      PAREN_END: Token[];
    },
    'paren_clause'
  > {}

export interface CstCallExpression
  extends Rule<
    {
      PAREN_START: Token[];
      VARIABLE: VariableRule[];
      COMMA: Token[];
      OPERATOR: Token[];
      expression_arguments: CstExpressionArguments[];
      PAREN_END: Token[];
    },
    'call_expression'
  > {}

export interface FilterClauseSubType {
  is_group: false;
  field: string;
  logical_op?: string;
  comparison_op: string;
  comparison_sub_op?: string;
  value?: string | string[];
}
export interface FilterGroupSubType {
  is_group: true;
  logical_op: string;
  children?: FilterSubtype;
}

export type FilterSubtype = (FilterClauseSubType | FilterGroupSubType)[];

export const parseExpressionArguments = (cst: CstExpressionArguments) => {
logger.debug(`>>> Entering parseExpressionArguments(cst=${cst})`);
  if (cst.children.VARIABLE) {
logger.debug(`<<< Exiting parseExpressionArguments(cst=${cst})`);
    return parseVariableAsArray(cst.children.VARIABLE);
  }
  return undefined;
};

export const parseMultiClause = (
  cst: CstMultiClause,
  opt?: { logicalOperator?: string }
) => {
logger.debug(`>>> Entering parseMultiClause(cst=${cst},opt=${opt})`);
  const result: FilterGroupSubType = {
    is_group: true,
    logical_op: opt?.logicalOperator ?? 'and',
    children: [],
  };
  for (let index = 0; index < cst.children.clause.length; index++) {
    const clause = cst.children.clause[index];
    result.children.push(
      clause.name === 'and_or_clause'
        ? parseAndOrClause(clause)
        : clause.name === 'not_clause'
        ? parseNotClause(clause)
        : parseParenClause(clause)
    );
  }
logger.debug(`<<< Exiting parseMultiClause(cst=${cst},opt=${opt})`);
  return result;
};

export const parseNotClause = (cst: CstNotClause) => {
logger.debug(`>>> Entering parseNotClause(cst=${cst})`);
logger.debug(`<<< Exiting parseNotClause(cst=${cst})`);
  return parseParenClause(cst.children.clause[0], {
    logicalOperator: 'not',
  });
};

export const parseAndOrClause = (cst: CstAndOrClause) => {
logger.debug(`>>> Entering parseAndOrClause(cst=${cst})`);
  if (!['~and', '~or'].includes(cst.children.operator[0].image)) {
logger.debug(`<<< Exiting parseAndOrClause(cst=${cst})`);
    throw new InvalidFilterError({
      message: `Invalid filter expression. Expected a valid logical operator like '~or' or '~and', but found '${cst.children.operator[0].image}'`,
    });
  }
  return parseParenClause(cst.children.clause[0], {
    logicalOperator: cst.children.operator[0].image.replace('~', ''),
  });
};

export const parseParenClause = (
  cst: CstParenClause,
  opt?: { logicalOperator?: string }
) => {
logger.debug(`>>> Entering parseParenClause(cst=${cst},opt=${opt})`);
  const clause = cst.children.clause[0];
  if (clause.name === 'multi_clause') {
    return parseMultiClause(clause, opt);
  } else {
	logger.debug(`<<< Exiting parseParenClause(cst=${cst},opt=${opt})`);
    return parseCallExpression(clause, opt);
  }
};
export const parseCallExpression = (
  cst: CstCallExpression,
  opt?: { logicalOperator?: string }
) => {
logger.debug(`>>> Entering parseCallExpression(cst=${cst},opt=${opt})`);
  const operator = cst.children.OPERATOR[0].image;

  const result: FilterClauseSubType = {
    is_group: false,
    field: parseVariableAsString(cst.children.VARIABLE),
    comparison_op: operator as any,
    logical_op: opt?.logicalOperator,
  };
  if (
    cst.children.expression_arguments &&
    cst.children.expression_arguments[0]
  ) {
    const variables = parseExpressionArguments(
      cst.children.expression_arguments[0]
    );
    result.value = variables;
	logger.debug(`parseCallExpression(cst=${cst},opt=${opt}): result.value → ${result.value}`);
  }
  handleBlankOperator(result);
  handleInOperator(result);
  handleOperatorAndValue(result);
logger.debug(`<<< Exiting parseCallExpression(cst=${cst},opt=${opt})`);
  return result;
};

const handleBlankOperator = (filter: FilterClauseSubType) => {
logger.debug(`>>> Entering handleBlankOperator(filter=${filter})`);
  switch (filter.comparison_op) {
    case 'is':
      if (filter.value?.[0] === 'blank') {
        filter.comparison_op = 'blank';
		logger.debug(`handleBlankOperator(filter=${filter}): filter.comparison_op → ${filter.comparison_op}`);
        filter.value = undefined;
      } else if (filter.value?.[0] === 'notblank') {
        filter.comparison_op = 'notblank';
        filter.value = undefined;
      }
      break;
    case 'isblank':
    case 'is_blank':
      filter.comparison_op = 'blank';
      break;
    case 'isnotblank':
    case 'is_not_blank':
    case 'is_notblank':
      filter.comparison_op = 'notblank';
      break;
  }
logger.debug(`<<< Exiting handleBlankOperator(filter=${filter})`);
};

const handleInOperator = (filter: FilterClauseSubType) => {
logger.debug(`>>> Entering handleInOperator(filter=${filter})`);
  if (filter.comparison_op === 'in' && !Array.isArray(filter.value)) {
    filter.value = (filter.value as string)?.split(',');
	logger.debug(`<<< Exiting handleInOperator(filter=${filter})`);
  }
};

const handleOperatorAndValue = (filter: FilterClauseSubType) => {
logger.debug(`>>> Entering handleOperatorAndValue(filter=${filter})`);
  if (
    Array.isArray(filter.value) &&
    [
      'eq',
      'neq',
      'not',
      'like',
      'nlike',
      'empty',
      'notempty',
      'null',
      'notnull',
      'checked',
      'notchecked',
      'blank',
      'notblank',
      'allof',
      'anyof',
      'nallof',
      'nanyof',
      'gt',
      'lt',
      'gte',
      'lte',
      'ge',
      'le',
      'isnot',
      'is',
      'gb_eq',
    ].includes(filter.comparison_op)
  ) {
    if (filter.value.length === filter.value.filter((k) => k === null).length) {
      filter.value = null;
    } else {
      filter.value = filter.value.filter((k) => k).join(',');
    }
  }
  // for equality, replace with empty string if value is undefined
  else if (
    filter.value === undefined &&
    ['eq', 'neq', 'gb_eq'].includes(filter.comparison_op)
  ) {
    filter.value = '';
	logger.debug(`<<< Exiting handleOperatorAndValue(filter=${filter})`);
  }
};

export const parseCst = (cst: CstMultiClause) => {
logger.debug(`>>> Entering parseCst(cst=${cst})`);
logger.debug(`<<< Exiting parseCst(cst=${cst})`);
  return parseMultiClause(cst);
};
