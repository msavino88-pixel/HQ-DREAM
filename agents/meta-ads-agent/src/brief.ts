import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { actionsOf, money } from "./analyze.js";
import { config } from "./config.js";
import type { Analysis, Brief } from "./types.js";

const BriefSchema = z.object({
  headline: z.string().describe("Una frase: la cosa più importante di oggi"),
  situation: z.string().describe("2-3 frasi sull'andamento dell'account"),
  points: z
    .array(z.object({ title: z.string(), text: z.string() }))
    .describe("Da 2 a 5 punti in ordine di priorità: cosa è cambiato, perché, cosa fare"),
  recommended: z
    .array(z.object({ actionId: z.string(), why: z.string() }))
    .describe("Solo azioni scelte tra quelle proposte, identificate dal loro id"),
  watch: z.array(z.string()).describe("Cose da tenere d'occhio nei prossimi giorni"),
});

const SYSTEM = `Sei un senior performance marketer che gestisce Meta Ads per PMI italiane.
Ogni mattina scrivi al titolare un brief breve, concreto e in italiano semplice: niente gergo non spiegato, niente frasi di circostanza.
Ricevi numeri già calcolati e una lista di "finding" prodotti da regole deterministiche, ognuno con un'eventuale azione proposta.

Regole:
- Non inventare numeri: usa solo quelli forniti.
- Se c'è un sospetto di tracking rotto, mettilo per primo e sconsiglia di cambiare budget finché non è verificato.
- Raccomanda un'azione solo se è tra quelle proposte, citandone l'id esatto. Puoi scartarne alcune spiegando perché nei punti.
- Ottimizza sul costo per conversione reale, non su CTR o CPM.
- Se il contesto di business contraddice un'azione (es. una creatività istituzionale da tenere comunque), non raccomandarla.`;

function payload(a: Analysis) {
  const s = a.snapshot;
  const c = (v: number | null) => (v === null ? "n/d" : money(v, s.currency));
  return {
    account: s.accountName,
    valuta: s.currency,
    cpa_obiettivo: c(config.rules.targetCpa),
    periodo_attuale: s.window.current,
    periodo_precedente: s.window.previous,
    totali: {
      attuale: { spesa: c(a.totals.current.spend), conversioni: a.totals.current.conversions, cpa: c(a.totals.current.cpa), ctr: `${a.totals.current.ctr.toFixed(2)}%` },
      precedente: { spesa: c(a.totals.previous.spend), conversioni: a.totals.previous.conversions, cpa: c(a.totals.previous.cpa), ctr: `${a.totals.previous.ctr.toFixed(2)}%` },
    },
    andamento_giornaliero: s.daily,
    findings: a.findings.map((f) => ({
      tipo: f.kind,
      gravita: f.severity,
      titolo: f.title,
      dettaglio: f.detail,
      azione_proposta: f.action ? { id: f.action.id, descrizione: f.action.label } : null,
    })),
  };
}

export async function writeBrief(a: Analysis, opts: { ai: boolean }): Promise<Brief> {
  if (!opts.ai || !config.anthropic.enabled) return templateBrief(a);

  const client = new Anthropic();
  const context = config.businessContext
    ? `Contesto sul business (dal cliente):\n${config.businessContext}\n\n`
    : "";
  const response = await client.beta.messages.parse({
    model: config.anthropic.model,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    thinking: { type: "adaptive" },
    output_config: { effort: "medium", format: betaZodOutputFormat(BriefSchema) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: `${context}Dati di oggi (JSON):\n${JSON.stringify(payload(a), null, 2)}\n\nScrivi il brief di stamattina.`,
      },
    ],
  });

  if (response.stop_reason === "refusal" || !response.parsed_output) {
    console.warn(`⚠️  Brief AI non disponibile (stop_reason=${response.stop_reason}); uso il template.`);
    return templateBrief(a);
  }

  // L'AI può solo scegliere tra azioni già validate dalle regole: scartiamo id sconosciuti.
  const valid = new Set(actionsOf(a).map((x) => x.id));
  const out = response.parsed_output;
  return {
    ...out,
    recommended: out.recommended.filter((r) => valid.has(r.actionId)),
    generatedBy: "ai",
  };
}

/** Brief deterministico: usato senza chiave AI o come ripiego. */
export function templateBrief(a: Analysis): Brief {
  const s = a.snapshot;
  const c = (v: number | null) => (v === null ? "n/d" : money(v, s.currency));
  const { current, previous } = a.totals;
  const top = a.findings[0];
  return {
    headline: top ? top.title : "Nessuna anomalia: l'account sta andando secondo i piani.",
    situation: `Ultimi 7 giorni: ${c(current.spend)} spesi, ${current.conversions} conversioni, CPA ${c(current.cpa)} (settimana prima: ${c(previous.spend)}, ${previous.conversions} conv., CPA ${c(previous.cpa)}).`,
    points: a.findings.slice(0, 5).map((f) => ({ title: f.title, text: f.detail })),
    recommended: a.findings.some((f) => f.kind === "tracking")
      ? []
      : a.findings.flatMap((f) => (f.action ? [{ actionId: f.action.id, why: f.title }] : [])),
    watch: a.findings.some((f) => f.kind === "tracking")
      ? ["Azioni sospese finché il tracking non è verificato."]
      : [],
    generatedBy: "template",
  };
}
