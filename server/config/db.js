require("dotenv").config();
const { Pool } = require("pg");

const connectionString = process.env.Database_Url || process.env.DATABASE_URL;
const poolConfig = {
  connectionTimeoutMillis: 5000,
  ssl: process.env.DB_SSL === "false" ? false : { rejectUnauthorized: false },
};

if (connectionString) {
  poolConfig.connectionString = connectionString;
} else {
  poolConfig.host = process.env.DB_HOST;
  poolConfig.port = process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined;
  poolConfig.user = process.env.DB_USER;
  poolConfig.password = process.env.DB_PASSWORD;
  poolConfig.database = process.env.DB_NAME;
}

const pool = new Pool(poolConfig);

pool.on("error", (err) => {
  console.error("Unexpected idle PostgreSQL client error:", err.message);
});

const query = (text, params) => pool.query(text, params);

module.exports = { query, pool };
