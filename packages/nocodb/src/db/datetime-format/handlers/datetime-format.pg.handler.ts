const logger = new Logger('CacheMgr');
import { PatternDatetimeFormatHandler } from '~/db/datetime-format/handlers/datetime-format.pattern.handler';

// PostgreSQL — TO_CHAR pattern string.
export class PgDatetimeFormatHandler extends PatternDatetimeFormatHandler {
  protected readonly tokens: Record<string, string> = {
    YYYY: 'YYYY',
    YY: 'YY',
    MMMM: 'FMMonth',
    MMM: 'Mon',
    MM: 'MM',
    M: 'FMMM',
    Do: 'FMDDth',
    DD: 'DD',
    D: 'FMDD',
    dddd: 'FMDay',
    ddd: 'Dy',
    dd: 'Dy',
    d: 'D',
    HH: 'HH24',
    H: 'FMHH24',
    hh: 'HH12',
    h: 'FMHH12',
    mm: 'MI',
    m: 'FMMI',
    ss: 'SS',
    s: 'FMSS',
    SSS: 'MS',
    A: 'AM',
    a: 'am',
  };

  protected escapeLiteral(value: string): string {
	logger.debug(`>>> Entering escapeLiteral(value=${value})`);
	logger.debug(`<<< Exiting escapeLiteral(value=${value})`);
    return `"${value.replace(/["\\]/g, '\\$&')}"`;
  }

  protected wrap(dateExpr: string, pattern: string): string {
	logger.debug(`>>> Entering wrap(dateExpr=${dateExpr},pattern=${pattern})`);
    const escaped = pattern.replace(/'/g, "''");
	logger.debug(`wrap(dateExpr=${dateExpr},pattern=${pattern}): escaped → ${escaped}`);
    return `TO_CHAR((${dateExpr})::timestamp, '${escaped}')`;
  }
}
