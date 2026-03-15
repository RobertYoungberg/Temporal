#!/usr/bin/env node
/**
 * Scheduler wrapper — runs agent.js on a daily cron inside a long-running
 * process. Use this when deploying to Railway, Render, Fly.io, or any
 * always-on host that doesn't have native cron.
 *
 * The job fires at 7:00 AM in the timezone set by TZ env var (default: America/Denver).
 *
 * Start with:  node scheduler.js
 */

import { execSync } from "child_process";
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SEND_HOUR   = parseInt(process.env.SEND_HOUR   || "7",  10); // 7 AM
const SEND_MINUTE = parseInt(process.env.SEND_MINUTE || "0",  10); // :00
const TZ          = process.env.TZ || "America/Denver";

function log(msg) {
  const ts = new Date().toLocaleString("en-US", { timeZone: TZ });
  const line = `[${ts}] ${msg}`;
  console.log(line);
  fs.appendFileSync(path.join(__dirname, "scheduler.log"), line + "\n");
}

function msUntilNext(hour, minute, tz) {
  const now  = new Date();
  const tzNow = new Date(now.toLocaleString("en-US", { timeZone: tz }));
  const next  = new Date(tzNow);
  next.setHours(hour, minute, 0, 0);
  if (next <= tzNow) next.setDate(next.getDate() + 1);
  return next - tzNow;
}

function runAgent() {
  log("Firing agent.js…");
  try {
    const out = execSync("node agent.js", {
      cwd: __dirname,
      env: process.env,
      timeout: 120_000,
    });
    log("Agent finished. Output:\n" + out.toString().trim());
  } catch (err) {
    log("Agent error: " + err.message);
  }
}

function scheduleNext() {
  const ms = msUntilNext(SEND_HOUR, SEND_MINUTE, TZ);
  const hrs = (ms / 3_600_000).toFixed(2);
  log(`Next send in ${hrs}h (${SEND_HOUR}:${String(SEND_MINUTE).padStart(2,"0")} ${TZ})`);
  setTimeout(() => {
    runAgent();
    scheduleNext();   // reschedule for the following day
  }, ms);
}

log(`Scheduler started — TZ=${TZ}, daily at ${SEND_HOUR}:${String(SEND_MINUTE).padStart(2,"0")}`);
scheduleNext();

// Keep the process alive
process.on("SIGTERM", () => { log("SIGTERM received — exiting."); process.exit(0); });
process.on("SIGINT",  () => { log("SIGINT received — exiting.");  process.exit(0); });
