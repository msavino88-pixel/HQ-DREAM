import { config } from "./config.js";
import { getAdStatus, getAdsetBudget, pauseAd, setAdsetDailyBudget } from "./meta.js";
import { getProposal, updateProposal } from "./store.js";

export interface ExecResult {
  ok: boolean;
  message: string;
}

/**
 * Esegue un'azione approvata. I guardrail stanno qui, nel codice, non nel prompt:
 * - solo pausa (mai eliminazione) e modifiche di budget entro MAX_BUDGET_CHANGE_PCT;
 * - lo stato viene riletto da Meta subito prima di agire (se è cambiato, ci si ferma);
 * - con LIVE_ACTIONS=false o in demo l'azione è solo simulata.
 */
export async function executeProposal(id: string): Promise<ExecResult> {
  const p = getProposal(id);
  if (!p) return { ok: false, message: `Azione ${id} non trovata.` };
  if (p.status !== "pending") return { ok: false, message: `Azione già gestita (stato: ${p.status}).` };

  const a = p.action;
  const simulate = p.demo || !config.liveActions;

  try {
    if (a.type === "set_adset_budget") {
      const from = a.fromBudgetMinor ?? 0;
      const to = a.toBudgetMinor ?? 0;
      const changePct = from ? (Math.abs(to - from) / from) * 100 : Infinity;
      if (changePct > config.rules.maxBudgetChangePct + 0.01) {
        throw new Error(`variazione ${changePct.toFixed(0)}% oltre il limite di ${config.rules.maxBudgetChangePct}%`);
      }
      if (!simulate) {
        const live = await getAdsetBudget(a.targetId);
        if (live !== from) {
          throw new Error(`il budget su Meta è cambiato (${live === null ? "non giornaliero" : (live / 100).toFixed(2)}): proposta non più valida`);
        }
        await setAdsetDailyBudget(a.targetId, to);
      }
    } else if (a.type === "pause_ad") {
      if (!simulate) {
        const status = await getAdStatus(a.targetId);
        if (status !== "ACTIVE") throw new Error(`l'inserzione non è più attiva (stato ${status})`);
        await pauseAd(a.targetId);
      }
    }
    const msg = simulate
      ? `🧪 Simulato: ${a.label} (${p.demo ? "modalità demo" : "LIVE_ACTIONS=false"})`
      : `✅ Fatto: ${a.label}`;
    updateProposal(id, simulate ? "simulated" : "executed", msg);
    return { ok: true, message: msg };
  } catch (e) {
    const msg = `⛔ Non eseguita: ${a.label} – ${(e as Error).message}`;
    updateProposal(id, "failed", msg);
    return { ok: false, message: msg };
  }
}

export function rejectProposal(id: string): ExecResult {
  const p = getProposal(id);
  if (!p || p.status !== "pending") return { ok: false, message: "Azione non più in attesa." };
  updateProposal(id, "rejected", "Ignorata dall'utente");
  return { ok: true, message: `❌ Ignorata: ${p.action.label}` };
}

/** Ricontrollo dopo l'esecuzione (come "checked again in 60 minutes"). */
export async function verifyProposal(id: string): Promise<string | null> {
  const p = getProposal(id);
  if (!p || p.status !== "executed") return null;
  const a = p.action;
  try {
    if (a.type === "pause_ad") {
      const s = await getAdStatus(a.targetId);
      return s === "PAUSED" ? `🔎 Verificato: "${a.targetName}" è in pausa.` : `⚠️ "${a.targetName}" risulta ${s}: controlla.`;
    }
    const b = await getAdsetBudget(a.targetId);
    return b === a.toBudgetMinor
      ? `🔎 Verificato: budget di "${a.targetName}" aggiornato.`
      : `⚠️ Il budget di "${a.targetName}" non corrisponde a quanto approvato: controlla.`;
  } catch (e) {
    return `⚠️ Verifica non riuscita per "${a.targetName}": ${(e as Error).message}`;
  }
}
