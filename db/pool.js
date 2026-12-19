const { Pool } = require('pg');
const config = require('../config/config');

if (!config.db.connectionString) {
  // eslint-disable-next-line no-console
  console.warn('[db] DATABASE_URL is not set. Database features will fail until it is configured.');
}

const pool = new Pool({
  connectionString: config.db.connectionString,
  ssl: config.db.ssl,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on('error', (err) => {
  // eslint-disable-next-line no-console
  console.error('[db] Unexpected error on idle client', err);
});

module.exports = pool;
