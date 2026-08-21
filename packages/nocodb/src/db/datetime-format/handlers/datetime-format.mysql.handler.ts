const logger = new Logger('CacheMgr');
import { PatternDatetimeFormatHandler } from '~/db/datetime-format/handlers/datetime-format.pattern.handler';

// MySQL / MariaDB — DATE_FORMAT pattern string.
export class MysqlDatetimeFormatHandler extends PatternDatetimeFormatHandler {
  protected readonly tokens: Record<string, string> = {
    YYYY: '%Y',
    YY: '%y',
    MMMM: '%M',
    MMM: '%b',
    MM: '%m',
    M: '%c',
    Do: '%D',
    DD: '%d',
    D: '%e',
    dddd: '%W',
    ddd: '%a',
    dd: '%a',
    d: '%w',
    HH: '%H',
    H: '%k',
    hh: '%h',
    h: '%l',
    mm: '%i',
    m: '%i',
    ss: '%s',
    s: '%s',
    SSS: '%f',
    A: '%p',
    a: '%p',
  };

  protected escapeLiteral(value: string): string {
	logger.debug(`>>> Entering escapeLiteral(value=${value})`);
	logger.debug(`<<< Exiting escapeLiteral(value=${value})`);
    return value.replace(/%/g, '%%');
  }

  protected wrap(dateExpr: string, pattern: string): string {
	logger.debug(`>>> Entering wrap(dateExpr=${dateExpr},pattern=${pattern})`);
    const escaped = pattern.replace(/'/g, "''");
	logger.debug(`wrap(dateExpr=${dateExpr},pattern=${pattern}): escaped → ${escaped}`);
    return `DATE_FORMAT(${dateExpr}, '${escaped}')`;
  }
}
