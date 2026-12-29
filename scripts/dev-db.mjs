// Runs a private MySQL 8 server for this project, separate from any installed MySQL service.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { dirname, join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const folder = join(root, ".local", "mysql");
const dataDir = join(folder, "data");
const pidFile = join(folder, "mysqld.pid");
const candidates = [process.env.MYSQLD_PATH, "C:\\mysql\\bin\\mysqld.exe", "C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysqld.exe", "/usr/sbin/mysqld", "/opt/homebrew/bin/mysqld"];
const mysqld = candidates.find((path) => path && existsSync(path)) ?? "mysqld";

// Reads the database address from backend/.env.
const readDatabaseUrl = () => {
  const envPath = join(root, "backend", ".env");
  if (!existsSync(envPath)) throw new Error('backend/.env is missing. Run "npm run setup" first.');
  return new URL(readFileSync(envPath, "utf8").match(/^DATABASE_URL=(.+)$/m)[1].trim());
};

// Resolves true when something accepts connections on the port.
const isListening = (port) =>
  new Promise((done) => {
    const socket = connect(port, "127.0.0.1");
    socket.once("connect", () => { socket.destroy(); done(true); });
    socket.once("error", () => done(false));
  });

// True when the server on the port is the one this folder started.
const isOurs = () => {
  if (!existsSync(pidFile)) return false;
  try {
    return process.kill(Number(readFileSync(pidFile, "utf8")), 0);
  } catch {
    return false;
  }
};

// Starts the server and creates the data folder and database user on first use.
const start = async () => {
  const url = readDatabaseUrl();
  const port = Number(url.port || 3306);
  if (await isListening(port)) {
    if (isOurs()) return console.log(`The project database is already running on port ${port}.`);
    console.error(`Another program uses port ${port}, for example a second copy of this project. Stop it, or change the port in DATABASE_URL in backend/.env.`);
    process.exit(1);
  }
  mkdirSync(folder, { recursive: true });
  const args = ["--no-defaults", `--datadir=${dataDir}`, `--port=${port}`, "--bind-address=127.0.0.1", "--mysqlx=OFF", `--pid-file=${pidFile}`];
  const initFile = join(folder, "init.sql");
  if (!existsSync(dataDir)) {
    const made = spawnSync(mysqld, ["--no-defaults", "--initialize-insecure", `--datadir=${dataDir}`], { encoding: "utf8" });
    if (made.status !== 0) throw new Error(made.stderr || String(made.error));
    const { username, password, pathname } = url;
    writeFileSync(initFile, [
      `ALTER USER 'root'@'localhost' IDENTIFIED BY '${password}';`,
      `CREATE DATABASE IF NOT EXISTS \`${pathname.slice(1)}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;`,
      `CREATE USER '${username}'@'%' IDENTIFIED BY '${password}';`,
      `GRANT ALL PRIVILEGES ON *.* TO '${username}'@'%';`,
    ].join("\n"), { mode: 0o600 });
    args.push(`--init-file=${initFile}`);
  }
  const log = openSync(join(folder, "mysqld.log"), "a");
  spawn(mysqld, args, { cwd: dirname(dataDir), detached: true, windowsHide: true, stdio: ["ignore", log, log] }).unref();
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (await isListening(port)) {
      rmSync(initFile, { force: true });
      return console.log(`MySQL is ready on 127.0.0.1:${port}`);
    }
    await new Promise((done) => setTimeout(done, 500));
  }
  throw new Error("MySQL did not start. See .local/mysql/mysqld.log");
};

// Stops only the server this script started.
const stop = () => {
  if (!existsSync(pidFile)) return console.log("The project database is not running.");
  const { username, password, port } = readDatabaseUrl();
  const mysqladmin = join(dirname(mysqld), process.platform === "win32" ? "mysqladmin.exe" : "mysqladmin");
  const result = spawnSync(mysqladmin, ["-h127.0.0.1", `-P${port}`, `-u${username}`, "shutdown"], { encoding: "utf8", env: { ...process.env, MYSQL_PWD: password } });
  console.log(result.status === 0 ? "MySQL stopped." : result.stderr);
};

if (process.argv[2] === "stop") stop();
else await start();
