import pg from 'pg';

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
});

try {
  await client.connect();
  console.log('Connected successfully!');

  const result = await client.query('SELECT NOW()');
  console.log(result.rows);
} catch (error) {
  console.error(error);
} finally {
  await client.end().catch(() => {});
}

