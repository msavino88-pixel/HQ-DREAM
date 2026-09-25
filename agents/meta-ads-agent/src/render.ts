import { actionsOf } from "./analyze.js";
import type { Analysis, Brief, ProposedAction } from "./types.js";

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function recommendedActions(a: Analysis, b: Brief): { action: ProposedAction; why: string }[] {
  const byId = new Map(actionsOf(a).map((x) => [x.id, x]));
  return b.recommended.flatMap((r) => {
    const action = byId.get(r.actionId);
    return action ? [{ action, why: r.why }] : [];
  });
}

export function toMarkdown(a: Analysis, b: Brief): string {
  const s = a.snapshot;
  const lines = [
    `# Brief Meta Ads – ${s.accountName}`,
    `_${s.window.current[0]} → ${s.window.current[1]}${s.demo ? " · DATI DEMO" : ""} · scritto da ${b.generatedBy === "ai" ? "AI" : "template"}_`,
    "",
    `**${b.headline}**`,
    "",
    b.situation,
    "",
    ...b.points.flatMap((p) => [`### ${p.title}`, p.text, ""]),
  ];
  const recs = recommendedActions(a, b);
  if (recs.length) {
    lines.push("## Azioni proposte (richiedono approvazione)");
    recs.forEach((r, i) => lines.push(`${i + 1}. **${r.action.label}** — ${r.why}  \n   id: \`${r.action.id}\``));
    lines.push("");
  }
  if (b.watch.length) {
    lines.push("## Da monitorare", ...b.watch.map((w) => `- ${w}`), "");
  }
  return lines.join("\n");
}

export function toTelegram(a: Analysis, b: Brief): string {
  const s = a.snapshot;
  const parts = [
    `📊 <b>Brief Meta Ads – ${esc(s.accountName)}</b>${s.demo ? " <i>(demo)</i>" : ""}`,
    `<i>${s.window.current[0]} → ${s.window.current[1]}</i>`,
    "",
    `<b>${esc(b.headline)}</b>`,
    esc(b.situation),
    "",
    ...b.points.map((p) => `• <b>${esc(p.title)}</b>\n${esc(p.text)}`),
  ];
  if (b.watch.length) parts.push("", "👀 <b>Da monitorare</b>", ...b.watch.map((w) => `– ${esc(w)}`));
  const text = parts.join("\n");
  return text.length > 3900 ? `${text.slice(0, 3890)}…` : text;
}

export function actionMessage(action: ProposedAction, why: string, n: number): string {
  return `⚡ <b>Azione ${n}</b>: ${esc(action.label)}\n${esc(why)}`;
}
