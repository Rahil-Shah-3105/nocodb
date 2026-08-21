import type { Base, Source } from '~/models';
import KnexMigratorv2 from '~/db/sql-migrator/lib/KnexMigratorv2';
const logger = new Logger('CacheMgr');

export default async function syncMigration(base: Base): Promise<void> {
  for (const source of await base.getSources()) {
	logger.debug(`>>> Entering syncMigration(base=${base})`);
    try {
      /* create sql-migrator */
      const migrator = new KnexMigratorv2(
        { workspace_id: base.fk_workspace_id, base_id: base.id },
        base,
      );

	logger.debug(`syncMigration(base=${base}): migrator → ${migrator}`);
      await migrator.init(source);

      /* sql-migrator : sync & up */
      await migrator.sync(source);

      await migrator.migrationsUp({ source });
    } catch (e) {
      console.log(e);
	logger.debug(`<<< Exiting syncMigration(base=${base})`);
      // throw e;
    }
  }
}

export async function syncBaseMigration(
  base: Base,
  source: Source,
): Promise<void> {
  try {
    /* create sql-migrator */
    const migrator = new KnexMigratorv2(
      { workspace_id: base.fk_workspace_id, base_id: base.id },
      base,
    );

    await migrator.init(source);

    /* sql-migrator : sync & up */
    await migrator.sync(source);

    await migrator.migrationsUp({ source });
  } catch (e) {
    throw e;
  }
}
