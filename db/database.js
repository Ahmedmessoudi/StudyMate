import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = process.env.STUDYMATE_DB_PATH || path.join(__dirname, 'studymate.db');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

// Ouverture de la base SQLite locale avec journal WAL pour la réactivité
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

/**
 * Initialise le schéma SQL si les tables n'existent pas encore.
 */
export function initSchema() {
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schemaSql);
}

export default db;
