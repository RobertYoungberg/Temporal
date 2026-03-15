#!/usr/bin/env node
/**
 * Temporal Matching Daily Email Agent
 * Selects a random concept from Temporal Matching → Area → Resource 1,
 * summarizes it with Claude, and sends via Gmail.
 *
 * Usage:
 *   node agent.js              — run once (send today's email)
 *   node agent.js --preview    — print email to console without sending
 *   node agent.js --concept 5  — force a specific concept index
 */

import Anthropic from "@anthropic-ai/sdk";
import nodemailer from "nodemailer";
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ─── Config ──────────────────────────────────────────────────────────────────

const CONFIG = {
  // Anthropic
  anthropicApiKey: process.env.ANTHROPIC_API_KEY,
  model: "claude-opus-4-5",

  // Gmail SMTP (App Password — see README)
  gmailUser: process.env.GMAIL_USER,       // your.email@gmail.com
  gmailAppPassword: process.env.GMAIL_APP_PASSWORD,
  recipientEmail: process.env.RECIPIENT_EMAIL || process.env.GMAIL_USER,

  // Source
  baseUrl: "https://prism.sustainability-directory.com/area",
  resourcePath: "resource/1",
};

// ─── Temporal Concepts ───────────────────────────────────────────────────────

const CONCEPTS = [
  { name: "Temporal Matching",                        slug: "temporal-matching" },
  { name: "Temporal Latency",                         slug: "temporal-latency" },
  { name: "Temporal Ecological Reserve",              slug: "temporal-ecological-reserve" },
  { name: "Temporal Boundary",                        slug: "temporal-boundary" },
  { name: "Temporal Optimization",                    slug: "temporal-optimization" },
  { name: "Temporal Integration",                     slug: "temporal-integration" },
  { name: "Temporal Indicator",                       slug: "temporal-indicator" },
  { name: "Temporal Continuity",                      slug: "temporal-continuity" },
  { name: "Temporal Equity",                          slug: "temporal-equity" },
  { name: "Temporal Risk Assessment",                 slug: "temporal-risk-assessment" },
  { name: "Temporal LCA Modeling",                    slug: "temporal-lca-modeling" },
  { name: "Temporal Energy Matching",                 slug: "temporal-energy-matching" },
  { name: "Temporal Resource Allocation",             slug: "temporal-resource-allocation" },
  { name: "Spatio-Temporal Optimization Heuristic",   slug: "spatio-temporal-optimization-heuristic" },
  { name: "Temporal Locus of Data Collection",        slug: "temporal-locus-of-data-collection" },
  { name: "Temporal Harmony",                        slug: "temporal-harmony" },
  { name: "Temporal Ethics & Equity",                slug: "temporal-ethics-equity" },
  { name: "Temporal Sustainability",                  slug: "temporal-sustainability" },
  { name: "Temporal Well-being",                     slug: "temporal-well-being" },
  { name: "Temporal Literacy",                       slug: "temporal-literacy" },
  { name: "Future Self-Continuity",                  slug: "future-self-continuity" },
  { name: "Temporal Empowerment",                    slug: "temporal-empowerment" },
  { name: "Transparency Decay Index",                slug: "transparency-decay-index" },
  { name: "Spatial-Temporal Data",                   slug: "spatial-temporal-data" },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function pickConcept(forceIndex) {
  if (forceIndex !== undefined) return CONCEPTS[forceIndex % CONCEPTS.length];
  // Deterministic daily pick — same concept all day, different each day
  const today = new Date();
  const seed =
    today.getFullYear() * 10000 +
    (today.getMonth() + 1) * 100 +
    today.getDate();
  return CONCEPTS[seed % CONCEPTS.length];
}

function conceptUrl(concept) {
  return `${CONFIG.baseUrl}/${concept.slug}/${CONFIG.resourcePath}/`;
}

function log(msg) {
  const ts = new Date().toISOString();
  const line = `[${ts}] ${msg}`;
  console.log(line);
  // Append to run log
  const logFile = path.join(__dirname, "agent.log");
  fs.appendFileSync(logFile, line + "\n");
}

// ─── Step 1: Generate email body via Claude ───────────────────────────────────

async function generateEmailBody(concept, url) {
  log(`Generating summary for "${concept.name}" (${url})`);

  const client = new Anthropic({ apiKey: CONFIG.anthropicApiKey });

  const systemPrompt = `You are an expert sustainability and clean-energy researcher writing a crisp daily email digest for an energy-sector professional.

Given a Temporal Matching concept name and its URL from the Sustainability Directory, write a clean, insightful email body that:
1. Opens with "Good morning!" — no subject line in the body
2. Names today's concept boldly on a line by itself
3. Has a "What it is:" section — 1 sharp sentence definition
4. Has a "Why it matters:" section — 2-3 sentences tying it to decarbonization, grid reliability, or clean-energy procurement
5. Has a "Real-world application:" section — 1 concrete example (company, policy, or project)
6. Ends with: "Read the full entry → [URL]"
7. Signs off: "— Your Temporal Matching Digest"

Total length: 160-220 words. Tone: professional, direct, no fluff. Plain text, no markdown.`;

  const response = await client.messages.create({
    model: CONFIG.model,
    max_tokens: 1000,
    system: systemPrompt,
    messages: [
      {
        role: "user",
        content: `Concept: ${concept.name}\nURL: ${url}\n\nWrite today's email digest.`,
      },
    ],
  });

  const body = response.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("");

  log(`Summary generated (${body.length} chars)`);
  return body;
}

// ─── Step 2: Send via Gmail SMTP ─────────────────────────────────────────────

async function sendEmail(concept, emailBody) {
  log(`Sending email to ${CONFIG.recipientEmail}`);

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: CONFIG.gmailUser,
      pass: CONFIG.gmailAppPassword,
    },
  });

  const subject = `Daily Concept: ${concept.name} — Temporal Matching Digest`;

  const info = await transporter.sendMail({
    from: `"Temporal Matching Digest" <${CONFIG.gmailUser}>`,
    to: CONFIG.recipientEmail,
    subject,
    text: emailBody,
    // Simple HTML wrapper for mail clients that prefer it
    html: `<pre style="font-family:Georgia,serif;font-size:15px;line-height:1.7;max-width:600px;white-space:pre-wrap;">${emailBody}</pre>`,
  });

  log(`Email sent. Message ID: ${info.messageId}`);
  return info;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const args = process.argv.slice(2);
  const preview = args.includes("--preview");
  const conceptIdx = (() => {
    const i = args.indexOf("--concept");
    return i !== -1 ? parseInt(args[i + 1], 10) : undefined;
  })();

  log("=== Temporal Matching Daily Email Agent ===");

  // Validate config
  if (!CONFIG.anthropicApiKey) throw new Error("Missing ANTHROPIC_API_KEY env var");
  if (!preview) {
    if (!CONFIG.gmailUser) throw new Error("Missing GMAIL_USER env var");
    if (!CONFIG.gmailAppPassword) throw new Error("Missing GMAIL_APP_PASSWORD env var");
  }

  const concept = pickConcept(conceptIdx);
  const url = conceptUrl(concept);
  log(`Selected concept: "${concept.name}"`);
  log(`URL: ${url}`);

  const emailBody = await generateEmailBody(concept, url);

  if (preview) {
    console.log("\n" + "─".repeat(60));
    console.log(`SUBJECT: Daily Concept: ${concept.name} — Temporal Matching Digest`);
    console.log("─".repeat(60));
    console.log(emailBody);
    console.log("─".repeat(60));
    log("Preview mode — email not sent.");
  } else {
    await sendEmail(concept, emailBody);
    log("Done.");
  }
}

main().catch((err) => {
  log(`FATAL: ${err.message}`);
  process.exit(1);
});
