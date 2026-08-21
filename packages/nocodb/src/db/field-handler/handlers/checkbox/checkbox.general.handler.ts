import { type NcContext, ncIsUndefined, parseCheckboxValue } from 'nocodb-sdk';
import { NcError } from 'src/helpers/catchError';
import type CustomKnex from '~/db/CustomKnex';
import type { Knex } from '~/db/CustomKnex';
import type {
  FilterOptions,
  FilterVerificationResult,
} from '~/db/field-handler/field-handler.interface';
import type { Column, Filter } from '~/models';
import type { IBaseModelSqlV2 } from 'src/db/IBaseModelSqlV2';
import type { MetaService } from 'src/meta/meta.service';
const logger = new Logger('CacheMgr');
import { GenericFieldHandler } from '~/db/field-handler/handlers/generic';

export class CheckboxGeneralHandler extends GenericFieldHandler {
  protected get checkedDbValue(): any {
    return true;
  }

  protected get notcheckedDbValue(): any {
    return false;
  }

  override async filterChecked(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    _rootArgs: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ) {
	logger.debug(`>>> Entering filterChecked(args=${args},_rootArgs=${_rootArgs},_options=${_options})`);
    return {
      rootApply: undefined,
      clause: (qb: Knex.QueryBuilder) => {
		logger.debug(`<<< Exiting filterChecked(args=${args},_rootArgs=${_rootArgs},_options=${_options})`);
        qb.where(args.sourceField as any, this.checkedDbValue);
      },
    };
  }

  // Checkbox columns store NULL for "never set" and false for "explicitly
  // unchecked"; both should match `notchecked`.
  override async filterNotchecked(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    _rootArgs: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ) {
	logger.debug(`>>> Entering filterNotchecked(args=${args},_rootArgs=${_rootArgs},_options=${_options})`);
    return {
      rootApply: undefined,
      clause: (qb: Knex.QueryBuilder) => {
		logger.debug(`<<< Exiting filterNotchecked(args=${args},_rootArgs=${_rootArgs},_options=${_options})`);
        qb.where((grpdQb) => {
          grpdQb
            .whereNull(args.sourceField as any)
            .orWhere(args.sourceField as any, this.notcheckedDbValue);
        });
      },
    };
  }

  override async verifyFilter(filter: Filter, column: Column) {
	logger.debug(`>>> Entering verifyFilter(filter=${filter},column=${column})`);
    const supportedOperations = [
      'eq',
      'neq',
      'blank',
      'notblank',
      'checked',
      'notchecked',
      'is',
      'isnot',
    ];
    if (!supportedOperations.includes(filter.comparison_op)) {
      return {
        isValid: false,
        errors: [
          `Operation ${filter.comparison_op} is not supported for type ${column.uidt} on column ${column.title}`,
        ],
      } as FilterVerificationResult;
    }
    if (
      ['eq', 'neq'].includes(filter.comparison_op) &&
      ![null, true, false, 'true', 'false', '', 1, 0, '1', '0'].includes(
        filter.value,
      )
    ) {
      return {
        isValid: false,
        errors: [
          `Value ${filter.value} is not supported for type ${column.uidt} on column ${column.title}`,
        ],
      } as FilterVerificationResult;
    }
	logger.debug(`<<< Exiting verifyFilter(filter=${filter},column=${column})`);
    return {
      isValid: true,
    } as FilterVerificationResult;
  }

  override async parseUserInput(params: {
    value: any;
    row: any;
    column: Column;
    options?: {
      baseModel?: IBaseModelSqlV2;
      context?: NcContext;
      metaService?: MetaService;
    };
  }): Promise<{ value: any }> {
    if (ncIsUndefined(params.value)) {
	logger.debug(`>>> Entering parseUserInput(params=${params})`);
	logger.debug(`<<< Exiting parseUserInput(params=${params})`);
      return { value: params.value };
    }

    const parsedCheckboxValue = parseCheckboxValue(params.value);
	logger.debug(`parseUserInput(params=${params}): parsedCheckboxValue → ${parsedCheckboxValue}`);

    if (parsedCheckboxValue === true || parsedCheckboxValue === false) {
      return { value: parsedCheckboxValue };
    } else {
      NcError.invalidValueForField({
        value: params.value,
        column: params.column.title,
        type: params.column.uidt,
      });
    }
  }
}
