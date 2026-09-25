import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";
import type { ProposedAction } from "./types.js";

export type ProposalStatus = "pending" | "executed" | "simulated" | "rejected" | "failed" | "expired";

export interface Proposal {
  action: ProposedAction;
  status: ProposalStatus;
  demo: boolean;
  createdAt: string;
  updatedAt: string;
  result?: string;
}

const file = () => path.join(config.dataDir, "proposals.json");
const logFile = () => path.join(config.dataDir, "actions.log");
const EXPIRY_MS = 48 * 3600 * 1000;

function load(): Record<string, Proposal> {
  try {
    return JSON.parse(fs.readFileSync(file(), "utf8")) as Record<string, Proposal>;
  } catch {
    return {};
  }
}

function save(all: Record<string, Proposal>) {
  fs.mkdirSync(config.dataDir, { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(all, null, 2));
}

export function addProposals(actions: ProposedAction[], demo: boolean) {
  const all = load();
  const now = new Date().toISOString();
  for (const action of actions) {
    if (all[action.id]?.status === "pending" || !all[action.id]) {
      all[action.id] = { action, status: "pending", demo, createdAt: now, updatedAt: now };
    }
  }
  save(all);
}

export function getProposal(id: string): Proposal | undefined {
  const p = load()[id];
  if (p && p.status === "pending" && Date.now() - Date.parse(p.createdAt) > EXPIRY_MS) {
    updateProposal(id, "expired", "Proposta scaduta dopo 48 ore: i dati non sono più attuali.");
    return { ...p, status: "expired" };
  }
  return p;
}

export function pendingProposals(): Proposal[] {
  return Object.keys(load())
    .map((id) => getProposal(id)!)
    .filter((p) => p.status === "pending");
}

export function updateProposal(id: string, status: ProposalStatus, result?: string) {
  const all = load();
  if (!all[id]) return;
  all[id] = { ...all[id], status, result, updatedAt: new Date().toISOString() };
  save(all);
  fs.appendFileSync(logFile(), `${new Date().toISOString()}\t${id}\t${status}\t${result ?? ""}\n`);
}

export function saveBriefFile(date: string, markdown: string): string {
  const dir = path.join(config.dataDir, "briefs");
  fs.mkdirSync(dir, { recursive: true });
  const p = path.join(dir, `${date}.md`);
  fs.writeFileSync(p, markdown);
  return p;
}
