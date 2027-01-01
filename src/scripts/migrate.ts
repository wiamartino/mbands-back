import dataSource from '../data-source';

// Any fixed number works, as long as nothing else in this database uses it
const MIGRATION_LOCK = 727_001;

/**
 * Applies pending migrations, one process at a time.
 *
 *   npm run migration:run:prod   (compiled; the Docker image runs it on start)
 *
 * Unlike the TypeORM command line, this holds a database lock meanwhile, so
 * containers that start together wait for each other instead of both
 * applying the same migrations and one of them crashing.
 */
async function main(): Promise<void> {
  // Print only errors and the result, not every SQL query
  dataSource.setOptions({ logging: ['error'] });
  await dataSource.initialize();
  try {
    // The lock belongs to this connection, and ends with it if we crash
    const lock = dataSource.createQueryRunner();
    try {
      await lock.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK]);
      const applied = await dataSource.runMigrations();
      console.log(
        applied.length > 0
          ? `Applied migrations: ${applied.map((m) => m.name).join(', ')}`
          : 'No pending migrations',
      );
      await lock.query('SELECT pg_advisory_unlock($1)', [MIGRATION_LOCK]);
    } finally {
      await lock.release();
    }
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: Error) => {
  console.error(error);
  process.exit(1);
});
