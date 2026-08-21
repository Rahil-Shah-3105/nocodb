const logger = new Logger('CacheMgr');
export default class Result<T = any> {
  public code: any;
  public sql_code?: string;
  public message: any;
  public data: T;
  public object: any;
  constructor(code = 0, message = '', data: T | any = {}, sql_code?: string) {
	logger.debug(`>>> Entering constructor(code=${code},message=${message},data=${data},sql_code=${sql_code})`);
    this.code = code;
    this.message = message;
	logger.debug(`constructor(code=${code},message=${message},data=${data},sql_code=${sql_code}): this.code → ${this.code}`);
	logger.debug(`constructor(code=${code},message=${message},data=${data},sql_code=${sql_code}): this.sql_code → ${this.sql_code}`);
    this.data = data;
    this.sql_code = sql_code;
  }
}
