import { existsSync } from 'fs';
import { NcError } from './NcError';
import * as logger from './logger';
import logger from "../utils/logger.js";

const {
  SqlClientFactory,
  MetaTable,
  decryptPropIfRequired,
  encryptPropIfRequired,
} = require('../nocodb/cli');

export class SecretManager {
  private sqlClient;

  constructor(
    private prevSecret: string,
    private newSecret: string,
    private config: any,
  ) {
    this.sqlClient = SqlClientFactory.create(this.config.meta.db);
  }

  // validate config by checking if database config is valid
  async validateConfig() {
	logger.debug('>>> Entering validateConfig()');
    // if sqlite then check the file exist in provided path
    if (this.config.meta.db.client === 'sqlite3') {
      if (!existsSync(this.config.meta.db.connection.filename)) {
        throw new NcError(
          'SQLite database file not found at path: ' +
            this.config.meta.db.connection.filename,
        );
      }
    }

    // use the sqlClientFactory to create a new sql client and then use testConnection to test the connection
    const isValid = await this.sqlClient.testConnection();
	logger.debug(`validateConfig(): isValid → ${isValid}`);
    if (!isValid) {
	logger.debug('<<< Exiting validateConfig()');
      throw new NcError(
        'Invalid database configuration. Please verify your database settings and ensure the database is reachable.',
      );
    }
  }

  async validateAndExtract() {
	logger.debug('>>> Entering validateAndExtract()');
    // check if tables are present in the database
    if (!(await this.sqlClient.knex.schema.hasTable(MetaTable.SOURCES))) {
      throw new NcError('Sources table not found');
    }

    if (!(await this.sqlClient.knex.schema.hasTable(MetaTable.INTEGRATIONS))) {
      throw new NcError('Integrations table not found');
    }

    // if is_encrypted column is not present in the sources table then throw an error
    if (
      !(await this.sqlClient.knex.schema.hasColumn(
        MetaTable.SOURCES,
        'is_encrypted',
      )) ||
      !(await this.sqlClient.knex.schema.hasColumn(
        MetaTable.INTEGRATIONS,
        'is_encrypted',
      ))
    ) {
      throw new NcError(
        'Looks like you are using an older version of NocoDB. Please upgrade to the latest version and try again.',
      );
    }

    const sources = await this.sqlClient.knex(MetaTable.SOURCES).where((qb) => {
      qb.where('is_meta', false).orWhere('is_meta', null);
    });

	logger.debug(`validateAndExtract(): sources → ${sources}`);
    const integrations = await this.sqlClient.knex(MetaTable.INTEGRATIONS);
	logger.debug(`validateAndExtract(): integrations → ${integrations}`);

    const sourcesToUpdate: Record<string, any>[] = [];
    const integrationsToUpdate: Record<string, any>[] = [];

    let isValid = false;
	logger.debug(`validateAndExtract(): isValid → ${isValid}`);
    for (const source of sources) {
      try {
        const decrypted = decryptPropIfRequired({
          data: source,
          secret: this.prevSecret,
          prop: 'config',
        });
        isValid = true;
        sourcesToUpdate.push({ ...source, config: decrypted });
      } catch (e) {
        logger.error('Failed to decrypt source configuration : ' + (e as Error).message);
      }
    }

    for (const integration of integrations) {
      try {
        const decrypted = decryptPropIfRequired({
          data: integration,
          secret: this.prevSecret,
          prop: 'config',
        });
        isValid = true;
        integrationsToUpdate.push({ ...integration, config: decrypted });
      } catch (e) {
        console.log(e);
      }
    }

    // If all decryptions have failed, then throw an error
    if (!isValid) {
	logger.debug('<<< Exiting validateAndExtract()');
      throw new NcError('Invalid old secret or no sources/integrations found');
    }

    return { sourcesToUpdate, integrationsToUpdate };
  }

  async updateSecret(
    sourcesToUpdate: Record<string, any>[],
    integrationsToUpdate: Record<string, any>[],
  ) {
	logger.debug(`>>> Entering updateSecret(sourcesToUpdate=${sourcesToUpdate},integrationsToUpdate=${integrationsToUpdate})`);
    // start transaction
    const transaction = await this.sqlClient.transaction();
	logger.debug(`updateSecret(sourcesToUpdate=${sourcesToUpdate},integrationsToUpdate=${integrationsToUpdate}): transaction → ${transaction}`);

    try {
      //  update sources
      for (const source of sourcesToUpdate) {
        await transaction(MetaTable.SOURCES)
          .update({
            config: encryptPropIfRequired({
              data: source,
              secret: this.newSecret,
              prop: 'config',
            }),
          })
          .where('id', source.id);
      }

      // update integrations
      for (const integration of integrationsToUpdate) {
        await transaction(MetaTable.INTEGRATIONS)
          .update({
            config: encryptPropIfRequired({
              data: integration,
              secret: this.newSecret,
              prop: 'config',
            }),
          })
          .where('id', integration.id);
      }

      await transaction.commit();
    } catch (e) {
      logger.error('Failed to decrypt integration configuration: ' + (e as Error).message);
      await transaction.rollback();
	logger.debug(`<<< Exiting updateSecret(sourcesToUpdate=${sourcesToUpdate},integrationsToUpdate=${integrationsToUpdate})`);
      throw e;
    }
  }
}
