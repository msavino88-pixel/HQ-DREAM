import dotenv from "dotenv";
import fs from "node:fs";

/** Cliente attivo: `--client blumm` oppure CLIENT=blumm. Legge clients/<nome>/.env e context.md. */
function clientName(): string {
  const i = process.argv.indexOf("--client");
  return (i >= 0 ? process.argv[i + 1] : process.env.CLIENT ?? "").trim().toLowerCase();
}
const client = clientName();
const clientDir = client ? `clients/${client}` : "";
if (clientDir && !fs.existsSync(clientDir)) {
  console.error(`❌ Cliente "${client}" non trovato: manca la cartella ${clientDir}`);
  process.exit(1);
}
// Le variabili del cliente vincono su quelle generali del .env principale.
if (clientDir) dotenv.config({ path: `${clientDir}/.env`, quiet: true });
dotenv.config({ quiet: true });

function num(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`${name} deve essere un numero (trovato "${raw}")`);
  return n;
}

function readContext(): string {
  const parts: string[] = [];
  if (process.env.BUSINESS_CONTEXT) parts.push(process.env.BUSINESS_CONTEXT);
  const file = clientDir ? `${clientDir}/context.md` : "context.md";
  if (fs.existsSync(file)) parts.push(fs.readFileSync(file, "utf8"));
  return parts.join("\n\n").trim();
}

const accountId = (process.env.META_AD_ACCOUNT_ID ?? "").trim();

export const config = {
  meta: {
    token: process.env.META_ACCESS_TOKEN ?? "",
    accountId: accountId && !accountId.startsWith("act_") ? `act_${accountId}` : accountId,
    apiVersion: process.env.META_API_VERSION || "v23.0",
  },
  anthropic: {
    enabled: Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN),
    model: process.env.ANTHROPIC_MODEL || "claude-opus-5",
  },
  telegram: {
    token: process.env.TELEGRAM_BOT_TOKEN ?? "",
    chatId: process.env.TELEGRAM_CHAT_ID ?? "",
  },
  rules: {
    conversionActions: (process.env.CONVERSION_ACTIONS ||
      "lead,offsite_conversion.fb_pixel_lead,onsite_conversion.lead_grouped")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    targetCpa: num("TARGET_CPA", 25),
    fatigueFrequency: num("FATIGUE_FREQUENCY", 3),
    maxBudgetChangePct: num("MAX_BUDGET_CHANGE_PCT", 20),
  },
  liveActions: process.env.LIVE_ACTIONS === "true",
  briefHour: num("BRIEF_HOUR", 7),
  businessContext: readContext(),
  client: client || "default",
  dataDir: client ? `data/${client}` : "data",
};

export type Config = typeof config;
