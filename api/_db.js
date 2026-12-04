import pg from 'pg';

const { Pool } = pg;

let pool;

export function getPool() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (connectionString) {
      pool = new Pool({
        connectionString,
        ssl: { rejectUnauthorized: process.env.PG_SSL_REJECT_UNAUTHORIZED === 'true' },
      });
    } else {
      const host = process.env.PGHOST;
      const port = Number(process.env.PGPORT || 6543);
      const user = process.env.PGUSER;
      const password = process.env.PGPASSWORD;
      const database = process.env.PGDATABASE || 'postgres';

      if (!host || !user || !password) {
        throw new Error(
          'Database credentials not configured. Set DATABASE_URL (or PGHOST, PGUSER, PGPASSWORD) in environment variables.'
        );
      }

      pool = new Pool({
        host,
        port,
        user,
        password,
        database,
        ssl: { rejectUnauthorized: process.env.PG_SSL_REJECT_UNAUTHORIZED === 'true' },
      });
    }
  }
  return pool;
}
