import { config } from "./config.js";
import type { AdStats, Analysis, Finding, ProposedAction, Snapshot, Totals } from "./types.js";

export function money(v: number, currency: string): string {
  return new Intl.NumberFormat("it-IT", { style: "currency", currency, maximumFractionDigits: 2 }).format(v);
}

const dec = (v: number, d = 2) =>
  v.toLocaleString("it-IT", { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (v: number) => `${v > 0 ? "+" : ""}${Math.round(v * 100)}%`;
const cpa = (s: { spend: number; conversions: number }) => (s.conversions > 0 ? s.spend / s.conversions : null);

function totals(rows: AdStats[]): Totals {
  const spend = rows.reduce((a, r) => a + r.spend, 0);
  const conversions = rows.reduce((a, r) => a + r.conversions, 0);
  const impressions = rows.reduce((a, r) => a + r.impressions, 0);
  const clicks = rows.reduce((a, r) => a + r.clicks, 0);
  return { spend, conversions, cpa: cpa({ spend, conversions }), ctr: impressions ? (clicks / impressions) * 100 : 0 };
}

/** ID corti e stabili nella giornata: stanno nei 64 byte del callback_data di Telegram. */
function actionId(type: string, target: string): string {
  const day = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  return `${type === "pause_ad" ? "p" : "b"}${target.slice(-10)}_${day}`;
}

export function analyze(snap: Snapshot): Analysis {
  const { targetCpa, fatigueFrequency, maxBudgetChangePct } = config.rules;
  const cur = (m: number) => money(m, snap.currency);
  const findings: Finding[] = [];
  const prevById = new Map(snap.previous.map((r) => [r.adId, r]));
  const adsetById = new Map(snap.adsets.map((a) => [a.id, a]));
  const t = { current: totals(snap.current), previous: totals(snap.previous) };

  // 1. Tracking: ieri spesa normale ma zero conversioni, quando di solito ce ne sono.
  const days = [...snap.daily].sort((a, b) => a.date.localeCompare(b.date));
  const yesterday = days.at(-1);
  const before = days.slice(-8, -1);
  const avgConv = before.length ? before.reduce((a, d) => a + d.conversions, 0) / before.length : 0;
  const avgSpend = before.length ? before.reduce((a, d) => a + d.spend, 0) / before.length : 0;
  if (yesterday && avgConv >= 2 && yesterday.conversions === 0 && yesterday.spend >= avgSpend * 0.5) {
    findings.push({
      kind: "tracking",
      severity: "critical",
      title: "Possibile tracking rotto",
      detail: `Ieri (${yesterday.date}) spesi ${cur(yesterday.spend)} con 0 conversioni, contro una media di ${dec(avgConv, 1)} al giorno. Verifica pixel/CAPI e il form prima di toccare le campagne.`,
    });
  }

  // 2. CPA dell'account in peggioramento.
  if (t.current.cpa && t.previous.cpa && t.current.cpa > t.previous.cpa * 1.3) {
    findings.push({
      kind: "cpa_spike",
      severity: "high",
      title: "CPA dell'account in salita",
      detail: `CPA ${cur(t.current.cpa)} negli ultimi 7 giorni vs ${cur(t.previous.cpa)} la settimana prima (${pct(t.current.cpa / t.previous.cpa - 1)}).`,
    });
  }

  const budgetRaisedFor = new Set<string>();
  const active = new Set(snap.activeAdIds);
  const activeAdsets = new Set(snap.adsets.filter((s) => s.status === "ACTIVE").map((s) => s.id));
  for (const ad of [...snap.current].sort((a, b) => b.spend - a.spend)) {
    // Le inserzioni già spente hanno speso nella settimana ma non richiedono azioni.
    if (!active.has(ad.adId)) continue;
    const prev = prevById.get(ad.adId);
    const adCpa = cpa(ad);

    // 3. Spreco: ha speso 1,5× il CPA obiettivo senza portare conversioni.
    if (ad.conversions === 0 && ad.spend >= targetCpa * 1.5) {
      findings.push({
        kind: "waste",
        severity: "high",
        title: `Spesa senza risultati: "${ad.adName}"`,
        detail: `${cur(ad.spend)} in 7 giorni, 0 conversioni (CTR ${dec(ad.ctr, 2)}%). Ad set "${ad.adsetName}".`,
        action: pauseAction(ad),
      });
      continue;
    }

    // 4. Fatica creativa: frequenza alta + CTR in calo + CPA in peggioramento.
    if (prev && ad.frequency >= fatigueFrequency && prev.ctr > 0 && ad.ctr <= prev.ctr * 0.75) {
      const prevCpa = cpa(prev);
      const worse = adCpa === null || (prevCpa !== null && adCpa > prevCpa * 1.2);
      if (worse) {
        findings.push({
          kind: "fatigue",
          severity: "high",
          title: `Creatività in fatica: "${ad.adName}"`,
          detail: `Frequenza ${dec(ad.frequency, 1)}, CTR ${dec(prev.ctr, 2)}% → ${dec(ad.ctr, 2)}% (${pct(ad.ctr / prev.ctr - 1)}), CPA ${prevCpa ? cur(prevCpa) : "n/d"} → ${adCpa ? cur(adCpa) : "n/d"}. Serve una nuova variante; nel frattempo si può mettere in pausa.`,
          action: adCpa === null || adCpa > targetCpa ? pauseAction(ad) : undefined,
        });
        continue;
      }
    }

    // 5. Vincente: CPA ben sotto obiettivo con volume sufficiente → +X% budget ad set.
    if (adCpa !== null && ad.conversions >= 3 && adCpa <= targetCpa * 0.7) {
      const set = adsetById.get(ad.adsetId);
      let action: ProposedAction | undefined;
      if (set?.dailyBudgetMinor && activeAdsets.has(set.id) && !budgetRaisedFor.has(set.id)) {
        budgetRaisedFor.add(set.id);
        const to = Math.round(set.dailyBudgetMinor * (1 + maxBudgetChangePct / 100));
        action = {
          id: actionId("set_adset_budget", set.id),
          type: "set_adset_budget",
          targetId: set.id,
          targetName: set.name,
          fromBudgetMinor: set.dailyBudgetMinor,
          toBudgetMinor: to,
          label: `Budget "${set.name}" ${cur(set.dailyBudgetMinor / 100)} → ${cur(to / 100)}/giorno`,
        };
      }
      findings.push({
        kind: "winner",
        severity: "medium",
        title: `Vincente: "${ad.adName}"`,
        detail: `CPA ${cur(adCpa)} (obiettivo ${cur(targetCpa)}) su ${ad.conversions} conversioni.${set && !set.dailyBudgetMinor ? " Budget gestito a livello campagna (CBO): scala dalla campagna." : ""}`,
        action,
      });
      continue;
    }

    // 6. Sotto-performante: converte, ma a più del doppio del CPA obiettivo.
    if (adCpa !== null && adCpa > targetCpa * 2 && ad.spend >= targetCpa * 2) {
      findings.push({
        kind: "underperformer",
        severity: "medium",
        title: `Sotto obiettivo: "${ad.adName}"`,
        detail: `CPA ${cur(adCpa)} su ${ad.conversions} conversioni, più del doppio dell'obiettivo (${cur(targetCpa)}).`,
        action: pauseAction(ad),
      });
    }
  }

  const order = { critical: 0, high: 1, medium: 2, info: 3 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);
  return { snapshot: snap, totals: t, findings };
}

function pauseAction(ad: AdStats): ProposedAction {
  return {
    id: actionId("pause_ad", ad.adId),
    type: "pause_ad",
    targetId: ad.adId,
    targetName: ad.adName,
    label: `Metti in pausa "${ad.adName}"`,
  };
}

export function actionsOf(a: Analysis): ProposedAction[] {
  return a.findings.flatMap((f) => (f.action ? [f.action] : []));
}
