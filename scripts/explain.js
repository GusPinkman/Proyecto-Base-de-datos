import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { database, options } from '../src/db.js';

const db = await mysql.createConnection({ ...options, database, multipleStatements: true });
try {
  const [[{ version }]] = await db.query('SELECT VERSION() AS version');
  console.log(`MySQL ${version}`);
  const sql = await readFile(new URL('../sql/04_optimizacion.sql', import.meta.url), 'utf8');
  const [results] = await db.query(sql);
  for (const rows of results) {
    if (!Array.isArray(rows)) continue;
    if (rows[0]?.etapa) {
      console.log(`\n${rows[0].etapa}`);
    } else if (rows[0]?.EXPLAIN) {
      console.log(rows[0].EXPLAIN);
    } else {
      console.table(rows);
    }
  }
} finally {
  await db.end();
}
