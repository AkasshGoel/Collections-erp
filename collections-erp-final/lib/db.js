const { Pool } = require('pg')

let pool

function getPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      max: 5,
    })
  }
  return pool
}

async function query(text, params) {
  const client = getPool()
  const result = await client.query(text, params)
  return result
}

module.exports = { query }
