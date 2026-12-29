// Creates both .env files with random local secrets. Existing files are kept.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const secret = (bytes) => randomBytes(bytes).toString("hex");

// Writes one env file from its example unless it already exists.
const createEnv = (folder, target, change = (text) => text) => {
  const path = resolve(root, folder, target);
  if (existsSync(path)) return console.log(`Kept existing ${folder}/${target}`);
  writeFileSync(path, change(readFileSync(resolve(root, folder, ".env.example"), "utf8")));
  console.log(`Created ${folder}/${target}`);
};

createEnv("backend", ".env", (text) =>
  text.replace("CHANGE_ME", secret(16)).replace("CHANGE_KEY", secret(32)).replace("SEED_PASSWORD=", `SEED_PASSWORD=Demo-${secret(6)}`),
);
createEnv("frontend", ".env.local");
