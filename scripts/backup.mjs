// Makes encrypted backups of the database and the uploaded files, and proves that they can be restored.
//   npm run backup                    makes a new backup
//   npm run backup:check -- <folder>  restores it into a temporary database, compares it and removes that database
//   npm run backup:restore -- <folder>  restores it into the empty database and upload folder of backend/.env
import { spawn, spawnSync } from "node:child_process";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { createReadStream, createWriteStream, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, closeSync, statSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { PassThrough, Transform, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip, createGzip } from "node:zlib";

const root = resolve(import.meta.dirname, "..");
const envPath = join(root, "backend", ".env");
const saved = existsSync(envPath) ? Object.fromEntries(readFileSync(envPath, "utf8").split(/\r?\n/).map((line) => /^([A-Z_]+)=(.*)$/.exec(line)).filter(Boolean).map(([, name, value]) => [name, value.trim().replace(/^"(.*)"$/, "$1")])) : {};
const setting = (name) => process.env[name] || saved[name];
const fail = (message) => { throw new Error(message); };

const url = new URL(setting("DATABASE_URL") ?? fail("DATABASE_URL is missing."));
const key = Buffer.from(setting("BACKUP_KEY") ?? setting("ENCRYPTION_KEY") ?? "", "hex");
if (key.length !== 32) fail("BACKUP_KEY or ENCRYPTION_KEY must hold 64 hexadecimal characters.");
const uploads = resolve(root, "backend", setting("UPLOAD_DIR") ?? "uploads");
const backups = resolve(root, setting("BACKUP_DIR") ?? join(".local", "backups"));
const bin = setting("MYSQL_BIN") ?? ["C:\\mysql\\bin", "C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin", "/usr/bin", "/opt/homebrew/bin"].find((folder) => ["mysql", "mysql.exe"].some((name) => existsSync(join(folder, name))));
const tool = (name) => (bin ? join(bin, name) : name);
const nameOf = (address) => decodeURIComponent(address.pathname.slice(1));

// The password travels in the environment, so it never shows in the list of running programs.
const login = (address) => ({
  args: ["--no-defaults", `--host=${address.hostname}`, `--port=${address.port || 3306}`, `--user=${decodeURIComponent(address.username)}`, "--default-character-set=utf8mb4"],
  env: { ...process.env, MYSQL_PWD: decodeURIComponent(address.password) },
});

const query = (address, sql, database = "") => {
  const { args, env } = login(address);
  const result = spawnSync(tool("mysql"), [...args, "--batch", "--skip-column-names", ...(database ? [database] : [])], { input: sql, encoding: "utf8", env });
  if (result.status !== 0) fail(result.stderr || String(result.error));
  return result.stdout.trim().split(/\r?\n/).filter(Boolean).map((line) => line.split("\t"));
};

const countRows = (address, database) => {
  const tables = query(address, `SELECT table_name FROM information_schema.tables WHERE table_schema = '${database}' AND table_type = 'BASE TABLE' ORDER BY table_name`).map(([name]) => name);
  if (!tables.length) return {};
  return Object.fromEntries(query(address, tables.map((name) => `SELECT '${name}', COUNT(*) FROM \`${name}\``).join(" UNION ALL "), database).map(([name, count]) => [name, Number(count)]));
};

// Each file starts with a random value and ends with a seal that shows any change.
const encryptTo = async (source, path, ...steps) => {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  let isFirst = true;
  const seal = new Transform({
    transform(chunk, _encoding, done) { if (isFirst) this.push(nonce); isFirst = false; done(null, chunk); },
    flush(done) { if (isFirst) this.push(nonce); this.push(cipher.getAuthTag()); done(); },
  });
  await pipeline(source, ...steps, cipher, seal, createWriteStream(path, { flags: "wx", mode: 0o600 }));
};

const decryptTo = async (path, ...steps) => {
  const { size } = statSync(path);
  const [nonce, tag] = [Buffer.alloc(12), Buffer.alloc(16)];
  const file = openSync(path, "r");
  readSync(file, nonce, 0, 12, 0);
  readSync(file, tag, 0, 16, size - 16);
  closeSync(file);
  const decipher = createDecipheriv("aes-256-gcm", key, nonce).setAuthTag(tag);
  // An empty file has nothing between the random value and the seal.
  const source = size > 28 ? createReadStream(path, { start: 12, end: size - 17 }) : new PassThrough().end();
  await pipeline(source, decipher, ...steps);
};

const finished = (child) => {
  let problem = "";
  child.stderr.on("data", (text) => { problem += text; });
  return new Promise((done, stop) => child.once("error", stop).once("close", (code) => (code === 0 ? done() : stop(new Error(problem || `Stopped with code ${code}`)))));
};

const make = async () => {
  const folder = join(backups, new Date().toISOString().replace(/[:.]/g, "-"));
  mkdirSync(join(folder, "files"), { recursive: true, mode: 0o700 });
  const database = nameOf(url);
  const before = countRows(url, database);
  const { args, env } = login(url);
  const dump = spawn(tool("mysqldump"), [...args, "--single-transaction", "--no-tablespaces", "--set-gtid-purged=OFF", "--hex-blob", database], { env, stdio: ["ignore", "pipe", "pipe"] });
  await Promise.all([finished(dump), encryptTo(dump.stdout, join(folder, "database.sql.gz.enc"), createGzip())]);
  // People may work during a backup, so a restored count can lie between these two.
  const after = countRows(url, database);
  const names = existsSync(uploads) ? readdirSync(uploads, { withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => entry.name) : [];
  for (const name of names) await encryptTo(createReadStream(join(uploads, name)), join(folder, "files", `${name}.enc`));
  writeFileSync(join(folder, "manifest.json"), JSON.stringify({ createdAt: new Date().toISOString(), rows: Object.fromEntries(Object.keys(after).map((name) => [name, [before[name] ?? 0, after[name]]])), files: names.length }, null, 2), { mode: 0o600 });
  console.log(`Backup ready: ${folder}\n${Object.keys(after).length} tables and ${names.length} files. Copy this folder to another place and keep the key apart from it.`);
};

const loadBackup = (given) => {
  const folder = given ? resolve(given) : fail("Give the folder of the backup.");
  if (!existsSync(join(folder, "manifest.json"))) fail("This backup is not complete. manifest.json is missing.");
  return { folder, manifest: JSON.parse(readFileSync(join(folder, "manifest.json"), "utf8")) };
};

const restoreDatabase = async (folder, address, database) => {
  const { args, env } = login(address);
  const client = spawn(tool("mysql"), [...args, database], { env, stdio: ["pipe", "ignore", "pipe"] });
  await Promise.all([finished(client), decryptTo(join(folder, "database.sql.gz.enc"), createGunzip(), client.stdin)]);
};

// Compares a restored database with the counts taken during the backup.
const compare = (address, database, { rows }) => {
  const restored = countRows(address, database);
  return Object.entries(rows).filter(([name, [low, high]]) => !(restored[name] >= Math.min(low, high) && restored[name] <= Math.max(low, high))).map(([name, counts]) => `${name}: ${restored[name] ?? "missing"}, expected ${counts.join(" to ")}`);
};

const check = async (given) => {
  const { folder, manifest } = loadBackup(given);
  // Give CHECK_DATABASE_URL to use another server for the test.
  const address = new URL(setting("CHECK_DATABASE_URL") ?? url.href);
  const database = `restore_check_${randomBytes(6).toString("hex")}`;
  query(address, `CREATE DATABASE \`${database}\` CHARACTER SET utf8mb4`);
  let problems;
  try {
    await restoreDatabase(folder, address, database);
    problems = compare(address, database, manifest);
  } finally {
    query(address, `DROP DATABASE \`${database}\``);
  }
  const names = readdirSync(join(folder, "files"));
  if (names.length !== manifest.files) problems.push(`files: ${names.length}, expected ${manifest.files}`);
  for (const name of names) await decryptTo(join(folder, "files", name), new Writable({ write(_chunk, _encoding, done) { done(); } })).catch(() => problems.push(`${name} is damaged`));
  if (problems.length) fail(`The backup does not match:\n${problems.join("\n")}`);
  console.log(`The backup can be restored: ${Object.keys(manifest.rows).length} tables and ${names.length} files are correct.`);
};

const restore = async (given) => {
  const { folder, manifest } = loadBackup(given);
  const database = nameOf(url);
  if (Object.keys(countRows(url, database)).length) fail(`The database ${database} is not empty. Nothing was changed.`);
  if (existsSync(uploads) && readdirSync(uploads).length) fail(`The folder ${uploads} is not empty. Nothing was changed.`);
  await restoreDatabase(folder, url, database);
  mkdirSync(uploads, { recursive: true });
  for (const name of readdirSync(join(folder, "files"))) await decryptTo(join(folder, "files", name), createWriteStream(join(uploads, basename(name, ".enc")), { flags: "wx", mode: 0o600 }));
  const problems = compare(url, database, manifest);
  if (problems.length) fail(`Restored, but these counts differ:\n${problems.join("\n")}`);
  console.log(`Restored ${database} and ${manifest.files} files.`);
};

const [, , command = "make", folder] = process.argv;
const commands = { make, check, restore };
await (commands[command] ?? (() => fail(`Unknown command ${command}. Use make, check or restore.`)))(folder).catch((error) => { console.error(error.message); process.exitCode = 1; });
