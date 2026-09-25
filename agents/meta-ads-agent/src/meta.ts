import { config } from "./config.js";
import { windows } from "./dates.js";
import type { AdStats, AdsetInfo, DailyPoint, Snapshot } from "./types.js";

type Json = Record<string, unknown>;

interface InsightRow {
  ad_id?: string;
  ad_name?: string;
  adset_id?: string;
  adset_name?: string;
  campaign_name?: string;
  spend?: string;
  impressions?: string;
  reach?: string;
  clicks?: string;
  frequency?: string;
  ctr?: string;
  cpm?: string;
  date_start?: string;
  actions?: { action_type: string; value: string }[];
}

export class MetaApiError extends Error {
  constructor(message: string, readonly code?: number) {
    super(message);
  }
}

function base(): string {
  return `https://graph.facebook.com/${config.meta.apiVersion}`;
}

function ensureCredentials() {
  if (!config.meta.token || !config.meta.accountId) {
    throw new MetaApiError(
      `Mancano META_ACCESS_TOKEN o META_AD_ACCOUNT_ID (${config.client === "default" ? ".env" : `clients/${config.client}/.env`}), oppure usa --demo.`,
    );
  }
}

async function request(method: "GET" | "POST", path: string, params: Json = {}): Promise<Json> {
  const url = new URL(`${base()}/${path}`);
  const body = new URLSearchParams();
  const target = method === "GET" ? url.searchParams : body;
  for (const [k, v] of Object.entries(params)) {
    target.set(k, typeof v === "string" ? v : JSON.stringify(v));
  }
  target.set("access_token", config.meta.token);

  const res = await fetch(url, method === "POST" ? { method, body } : { method });
  const json = (await res.json()) as Json;
  if (!res.ok || json.error) {
    const err = (json.error ?? {}) as { message?: string; code?: number };
    throw new MetaApiError(`Meta API ${res.status}: ${err.message ?? "errore sconosciuto"}`, err.code);
  }
  return json;
}

async function getAll<T>(path: string, params: Json): Promise<T[]> {
  const out: T[] = [];
  let page = await request("GET", path, { limit: 500, ...params });
  for (;;) {
    out.push(...((page.data as T[]) ?? []));
    const next = (page.paging as { next?: string } | undefined)?.next;
    if (!next) break;
    const res = await fetch(next);
    page = (await res.json()) as Json;
    if (page.error) throw new MetaApiError(`Meta API: ${(page.error as { message?: string }).message}`);
  }
  return out;
}

/** Nomi diversi con cui Meta riporta lo STESSO lead: fra questi si prende il massimo, non la somma. */
const LEAD_ALIASES = new Set([
  "lead",
  "offsite_conversion.fb_pixel_lead",
  "onsite_conversion.lead_grouped",
  "onsite_web_lead",
  "offsite_complete_registration_add_meta_leads",
]);

function conversionsOf(row: InsightRow): number {
  const wanted = new Set(config.rules.conversionActions);
  let leads = 0;
  let others = 0; // es. conversazioni WhatsApp, prenotazioni: contatti distinti, si sommano
  for (const a of row.actions ?? []) {
    if (!wanted.has(a.action_type)) continue;
    const v = Number(a.value) || 0;
    if (LEAD_ALIASES.has(a.action_type)) leads = Math.max(leads, v);
    else others += v;
  }
  return leads + others;
}

function toStats(row: InsightRow): AdStats {
  return {
    adId: row.ad_id ?? "",
    adName: row.ad_name ?? "",
    adsetId: row.adset_id ?? "",
    adsetName: row.adset_name ?? "",
    campaignName: row.campaign_name ?? "",
    spend: Number(row.spend ?? 0),
    impressions: Number(row.impressions ?? 0),
    reach: Number(row.reach ?? 0),
    clicks: Number(row.clicks ?? 0),
    conversions: conversionsOf(row),
    frequency: Number(row.frequency ?? 0),
    ctr: Number(row.ctr ?? 0),
    cpm: Number(row.cpm ?? 0),
  };
}

const AD_FIELDS =
  "ad_id,ad_name,adset_id,adset_name,campaign_name,spend,impressions,reach,clicks,frequency,ctr,cpm,actions";

async function adInsights(range: [string, string]): Promise<AdStats[]> {
  const rows = await getAll<InsightRow>(`${config.meta.accountId}/insights`, {
    level: "ad",
    fields: AD_FIELDS,
    time_range: { since: range[0], until: range[1] },
  });
  return rows.map(toStats).filter((s) => s.spend > 0 || s.impressions > 0);
}

async function dailyAccount(since: string, until: string): Promise<DailyPoint[]> {
  const rows = await getAll<InsightRow>(`${config.meta.accountId}/insights`, {
    level: "account",
    fields: "spend,actions",
    time_increment: 1,
    time_range: { since, until },
  });
  return rows.map((r) => ({
    date: r.date_start ?? "",
    spend: Number(r.spend ?? 0),
    conversions: conversionsOf(r),
  }));
}

async function adsets(): Promise<AdsetInfo[]> {
  const rows = await getAll<{ id: string; name: string; effective_status: string; daily_budget?: string }>(
    `${config.meta.accountId}/adsets`,
    { fields: "id,name,effective_status,daily_budget" },
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    status: r.effective_status,
    dailyBudgetMinor: r.daily_budget ? Number(r.daily_budget) : null,
  }));
}

async function activeAdIds(): Promise<string[]> {
  const rows = await getAll<{ id: string }>(`${config.meta.accountId}/ads`, {
    fields: "id",
    effective_status: ["ACTIVE"],
  });
  return rows.map((r) => r.id);
}

export async function fetchSnapshot(): Promise<Snapshot> {
  ensureCredentials();
  const w = windows();
  const [account, current, previous, daily, sets, active] = await Promise.all([
    request("GET", config.meta.accountId, { fields: "name,currency" }),
    adInsights(w.current),
    adInsights(w.previous),
    dailyAccount(w.previous[0], w.current[1]),
    adsets(),
    activeAdIds(),
  ]);
  return {
    accountId: config.meta.accountId,
    accountName: String(account.name ?? config.meta.accountId),
    currency: String(account.currency ?? "EUR"),
    window: w,
    current,
    previous,
    daily,
    adsets: sets,
    activeAdIds: active,
    demo: false,
  };
}

/** Tutti gli action_type registrati dall'account: serve a scegliere CONVERSION_ACTIONS. */
export async function listActionTypes(): Promise<{ type: string; count: number }[]> {
  ensureCredentials();
  const rows = await getAll<InsightRow>(`${config.meta.accountId}/insights`, {
    level: "account",
    fields: "actions",
    date_preset: "last_30d",
  });
  const totals = new Map<string, number>();
  for (const r of rows) for (const a of r.actions ?? []) totals.set(a.action_type, (totals.get(a.action_type) ?? 0) + Number(a.value));
  return [...totals].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count);
}

// ─── Scrittura (usata solo dopo approvazione, vedi actions.ts) ───

export async function getAdStatus(adId: string): Promise<string> {
  ensureCredentials();
  const r = await request("GET", adId, { fields: "effective_status" });
  return String(r.effective_status);
}

export async function getAdsetBudget(adsetId: string): Promise<number | null> {
  ensureCredentials();
  const r = await request("GET", adsetId, { fields: "daily_budget" });
  return r.daily_budget ? Number(r.daily_budget) : null;
}

export async function pauseAd(adId: string): Promise<void> {
  ensureCredentials();
  await request("POST", adId, { status: "PAUSED" });
}

export async function setAdsetDailyBudget(adsetId: string, minor: number): Promise<void> {
  ensureCredentials();
  await request("POST", adsetId, { daily_budget: String(Math.round(minor)) });
}
