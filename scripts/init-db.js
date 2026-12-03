import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { database, options } from '../src/db.js';

if (!/^[a-zA-Z][a-zA-Z0-9_]{0,47}$/.test(database)) {
  throw new Error('DB_NAME debe empezar con letra y tener hasta 48 caracteres alfanuméricos o guiones bajos.');
}
const db = await mysql.createConnection({ ...options, multipleStatements: true });
const lock = `pcfix:init:${database}`;
const sql = source => readFile(new URL(source, import.meta.url), 'utf8');
let locked = false;
try {
  const [[{ acquired }]] = await db.execute('SELECT GET_LOCK(?, 5) AS acquired', [lock]);
  locked = acquired === 1;
  if (!locked) throw new Error('Hay otra inicialización en curso.');
  await db.query(`CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`, [database]);
  await db.query('USE ??', [database]);
  const [objects] = await db.query('SHOW FULL TABLES');
  if (objects.length) {
    throw new Error(`La base ${database} ya contiene objetos. Usa otro DB_NAME para inicializar una base vacía.`);
  }
  await db.query(await sql('../TABLA. SQL'));
  await db.query(await sql('../sql/01_integridad_referencial.sql'));
  await db.query(await sql('../sql/03_ordenes_documentales.sql'));
  await db.beginTransaction();
  try {
    await db.query(await sql('../02_dml_poblado_datos.sql'));
    await db.commit();
  } catch (error) {
    await db.rollback();
    throw error;
  }
  const [[{ version }]] = await db.query('SELECT VERSION() AS version');
  console.log(`Base ${database} inicializada con sus tablas, datos y vista JSON en MySQL ${version}.`);
} finally {
  try {
    if (locked) await db.execute('SELECT RELEASE_LOCK(?)', [lock]);
  } finally {
    await db.end();
  }
}
