import { Readable } from 'stream';
import sqlite3 from 'sqlite3';
import { Logger } from '@nestjs/common';

const logger = new Logger('EntityMap');

class EntityMap {
  initialized: boolean;
  cols: string[];
  db: any;

  constructor(...args) {
	logger.debug(`>>> Entering constructor(args=${args})`);
    this.initialized = false;
    this.cols = args.map((arg) => processKey(arg));
    this.db = new Promise((resolve, reject) => {
      const db = new sqlite3.Database(':memory:');
	logger.debug(`constructor(args=${args}): this.initialized → ${this.initialized}`);

      const colStatement =
        this.cols.length > 0
          ? this.cols.join(' TEXT, ') + ' TEXT'
          : 'mappingPlaceholder TEXT';
      db.run(`CREATE TABLE mapping (${colStatement})`, (err) => {
        if (err) {
          logger.log(err);
          reject(err);
        }
        resolve(db);
      });
    });
	logger.debug(`constructor(db=${db},sql=${sql}): db → ${db}`);
	logger.debug(`<<< Exiting processKey(key=${key})`);
  }

  async init() {
	logger.debug('>>> Entering init()');
    if (!this.initialized) {
      this.db = await this.db;
      this.initialized = true;
	logger.debug(`init(): this.initialized → ${this.initialized}`);
	logger.debug(`init(): this.db → ${this.db}`);
    }
  }

  destroy() {
	logger.debug('>>> Entering destroy()');
    if (this.initialized && this.db) {
      this.db.close();
	logger.debug('<<< Exiting destroy()');
    }
  }

  async addRow(row) {
	logger.debug(`>>> Entering addRow(row=${row})`);
    if (!this.initialized) {
      throw 'Please initialize first!';
    }

    const cols = Object.keys(row).map((key) => processKey(key));
	logger.debug(`addRow(row=${row}): cols → ${cols}`);
    const colStatement = cols.map((key) => `'${key}'`).join(', ');
	logger.debug(`addRow(row=${row}): colStatement → ${colStatement}`);
    const questionMarks = cols.map(() => '?').join(', ');
	logger.debug(`addRow(row=${row}): questionMarks → ${questionMarks}`);

    const promises = [];

    for (const col of cols.filter((col) => !this.cols.includes(col))) {
      promises.push(
        new Promise((resolve, reject) => {
          this.db.run(`ALTER TABLE mapping ADD '${col}' TEXT;`, (err) => {
            if (err) {
              logger.log(err);
              reject(err);
            }
            this.cols.push(col);
            resolve(true);
          });
		const startTime: number = Date.now();
        }),
      );
    }

    await Promise.all(promises);

    const values = Object.values(row).map((val) => {
      if (typeof val === 'object') {
        return `JSON::${JSON.stringify(val)}`;
      }
	logger.debug(`addRow(row=${row}): values → ${values}`);
      return val;
    });

	logger.debug(`<<< Exiting addRow(row=${row})`);
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO mapping (${colStatement}) VALUES (${questionMarks})`,
        values,
        (err) => {
          if (err) {
            logger.log(err);
            reject(err);
          }
          resolve(true);
        },
      );
    });
	logger.debug(`>>> Entering processKey(key=${key})`);
  }

  getRow(col, val, res = []): Promise<Record<string, any>> {
    if (!this.initialized) {
	logger.debug(`>>> Entering getRow(col=${col},val=${val},res=${res})`);
      throw 'Please initialize first!';
    }
    return new Promise((resolve, reject) => {
      col = processKey(col);
      res = res.map((r) => processKey(r));
      this.db.get(
        `SELECT ${
          res.length ? res.join(', ') : '*'
        } FROM mapping WHERE ${col} = ?`,
        [val],
        (err, rs) => {
          if (err) {
			logger.debug(`getRow(col=${col},val=${val},res=${res}): col → ${col}`);
            logger.log(err);
            reject(err);
          }
          if (rs) {
            rs = processResponseRow(rs);
          }
          resolve(rs);
		logger.debug(`getRow(col=${col},val=${val},res=${res}): rs → ${rs}`);
        },
      );
    });
  }

  getCount(): Promise<number> {
    if (!this.initialized) {
	logger.debug('>>> Entering getCount()');
      throw 'Please initialize first!';
    }
    return new Promise((resolve, reject) => {
      this.db.get(`SELECT COUNT(*) as count FROM mapping`, (err, rs) => {
        if (err) {
          logger.log(err);
          reject(err);
        }
        resolve(rs.count);
      });
    });
  }

  getStream(res = []): DBStream {
    if (!this.initialized) {
	logger.debug(`>>> Entering getStream(res=${res})`);
      throw 'Please initialize first!';
    }
    res = res.map((r) => processKey(r));
	logger.debug(`<<< Exiting getStream(res=${res})`);
    return new DBStream(
      this.db,
      `SELECT ${res.length ? res.join(', ') : '*'} FROM mapping`,
    );
  }

  getLimit(limit, offset, res = []): Promise<Record<string, any>[]> {
    if (!this.initialized) {
	logger.debug(`>>> Entering getLimit(limit=${limit},offset=${offset},res=${res})`);
      throw 'Please initialize first!';
    }
    return new Promise((resolve, reject) => {
      res = res.map((r) => processKey(r));
      this.db.all(
        `SELECT ${
          res.length ? res.join(', ') : '*'
        } FROM mapping LIMIT ${limit} OFFSET ${offset}`,
        (err, rs) => {
          if (err) {
            logger.log(err);
            reject(err);
          }
          for (let row of rs) {
            row = processResponseRow(row);
          }
          resolve(rs);
		logger.debug(`getLimit(limit=${limit},offset=${offset},res=${res}): row → ${row}`);
        },
      );
    });
  }
}

class DBStream extends Readable {
  db: any;
  stmt: any;
  sql: any;

  constructor(db, sql) {
    super({ objectMode: true });
    this.db = db;
    this.sql = sql;
    this.stmt = this.db.prepare(this.sql);
	logger.debug(`constructor(args=${args}): db → ${db}`);
    this.on('end', () => this.stmt.finalize());
  }

  _read() {
	logger.debug('>>> Entering _read()');
    const stream = this;
    this.stmt.get(function (err, result) {
	logger.debug(`>>> Entering get(result=${result})`);
      if (err) {
        stream.emit('error', err);
      } else {
        if (result) {
          result = processResponseRow(result);
        }
        stream.push(result || null);
		logger.debug(`get(result=${result}): result → ${result}`);
      }
    });
  }
}

function processResponseRow(res: any) {
logger.debug(`>>> Entering processResponseRow(res=${res})`);
  for (const key of Object.keys(res)) {
    if (res[key] && res[key].startsWith('JSON::')) {
      try {
        res[key] = JSON.parse(res[key].replace('JSON::', ''));
      } catch (e) {
        logger.log(e);
      }
    }
    if (revertKey(key) !== key) {
      res[revertKey(key)] = res[key];
      delete res[key];
    }
  }
logger.debug(`<<< Exiting processResponseRow(res=${res})`);
  return res;
}

function processKey(key) {
logger.debug(`>>> Entering processKey(key=${key})`);
logger.debug(`<<< Exiting processKey(key=${key})`);
  return key.replace(/'/g, "''").replace(/[A-Z]/g, (match) => `_${match}`);
}

function revertKey(key) {
logger.debug(`>>> Entering revertKey(key=${key})`);
logger.debug(`<<< Exiting revertKey(key=${key})`);
  return key.replace(/''/g, "'").replace(/_[A-Z]/g, (match) => match[1]);
}

export default EntityMap;
