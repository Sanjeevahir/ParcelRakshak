const { Pool } = require('pg');

const databaseUrl = process.env.DATABASE_URL;

let poolConfig;

if (databaseUrl) {

  // Cloud PostgreSQL configuration

  poolConfig = {
    connectionString: databaseUrl,
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
  };

} else {

  // Prevent accidental local database fallback
  // when running in cloud production mode

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'DATABASE_URL is required in production.'
    );
  }

  // Existing local PostgreSQL configuration

  poolConfig = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || 'parcelrakshak',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD
  };

}

const pool = new Pool(poolConfig);

pool.on('error', (error) => {
  console.error(
    'Unexpected PostgreSQL pool error:',
    error.code || error.name
  );
});

module.exports = pool;