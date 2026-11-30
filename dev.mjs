// One command to run the whole site locally:  npm run dev   (from the shop/ folder)
// Starts the backend (port 5000) and the frontend (port 5173) together and prints which one fails and why.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const run = (name, dir, color) => {
  if (!existsSync(`${dir}/node_modules`)) {
    console.error(`\n[${name}] ${dir}/node_modules is missing. Run:  npm run install:all\n`);
    process.exit(1);
  }
  const p = spawn(npm, ["run", "dev"], { cwd: dir, stdio: ["ignore", "pipe", "pipe"], shell: process.platform === "win32" });
  const tag = `\x1b[${color}m[${name}]\x1b[0m `;
  const out = (d) => d.toString().split(/\r?\n/).filter(Boolean).forEach((l) => console.log(tag + l));
  p.stdout.on("data", out);
  p.stderr.on("data", out);
  p.on("exit", (code) => { console.error(`${tag}stopped (exit code ${code})`); });
  return p;
};

if (!existsSync("backend/.env")) console.warn("\n[!] backend/.env not found - copy backend/.env.example to backend/.env and fill in MONGODB_URI and the two token secrets.\n");
const procs = [run("backend", "backend", 36), run("frontend", "frontend", 35)];
const stop = () => procs.forEach((p) => p.kill());
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
