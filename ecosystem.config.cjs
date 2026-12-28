// PM2 processes for production. Start with: pm2 startOrReload ecosystem.config.cjs
const path = require("node:path");

module.exports = {
  apps: [
    // Keep one API process: request limits are counted in memory.
    { name: "clinic-api", cwd: path.join(__dirname, "backend"), script: "dist/main.js", instances: 1, exec_mode: "fork", env: { NODE_ENV: "production" }, max_memory_restart: "600M", kill_timeout: 10000 },
    { name: "clinic-web", cwd: path.join(__dirname, "frontend"), script: "node_modules/next/dist/bin/next", args: "start -p 3100 -H 127.0.0.1", instances: 1, exec_mode: "fork", env: { NODE_ENV: "production" }, max_memory_restart: "600M" },
  ],
};
