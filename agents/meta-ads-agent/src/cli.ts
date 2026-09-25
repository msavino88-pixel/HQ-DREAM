import { executeProposal, rejectProposal, verifyProposal } from "./actions.js";
import { actionsOf, analyze } from "./analyze.js";
import { writeBrief } from "./brief.js";
import { config } from "./config.js";
import { isoDay } from "./dates.js";
import { demoSnapshot } from "./demo.js";
import { fetchSnapshot, listActionTypes } from "./meta.js";
import { actionMessage, esc, recommendedActions, toMarkdown, toTelegram } from "./render.js";
import { addProposals, pendingProposals, saveBriefFile } from "./store.js";
import { answerCallback, clearButtons, getUpdates, sendMessage, telegramEnabled } from "./telegram.js";

const args = process.argv.slice(2);
// Argomenti posizionali (esclusi i flag e il valore di --client)
const positional = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--client");
const cmd = positional[0] ?? "help";
const flag = (f: string) => args.includes(f);
const demo = flag("--demo");
const VERIFY_AFTER_MS = 60 * 60 * 1000;

async function runBrief(opts: { demo: boolean; ai: boolean; send: boolean }) {
  const snap = opts.demo ? demoSnapshot({ incident: flag("--incident") }) : await fetchSnapshot();
  const analysis = analyze(snap);
  const brief = await writeBrief(analysis, { ai: opts.ai });
  // Registriamo tutte le azioni valide, ma presentiamo come pulsanti solo quelle raccomandate.
  addProposals(actionsOf(analysis), snap.demo);
  const md = toMarkdown(analysis, brief);
  const file = saveBriefFile(isoDay(new Date()), md);
  console.log(md);
  console.log(`\n💾 Salvato in ${file}`);

  const recs = recommendedActions(analysis, brief);
  if (opts.send && telegramEnabled() && config.telegram.chatId) {
    await sendMessage(toTelegram(analysis, brief));
    for (const [i, r] of recs.entries()) {
      await sendMessage(actionMessage(r.action, r.why, i + 1), [
        [
          { text: "✅ Approva", callback_data: `ok:${r.action.id}` },
          { text: "❌ Ignora", callback_data: `no:${r.action.id}` },
        ],
      ]);
    }
    console.log(`📨 Inviato su Telegram (${recs.length} azioni da approvare).`);
  } else if (opts.send) {
    console.log("ℹ️  Telegram non configurato: approva da terminale con `npm run approve -- <id>`.");
  }
  if (!config.liveActions && !snap.demo) console.log("🛡️  LIVE_ACTIONS=false: le azioni approvate saranno solo simulate.");
}

async function bot(opts: { demo: boolean; schedule: boolean }) {
  if (!telegramEnabled()) throw new Error("Imposta TELEGRAM_BOT_TOKEN nel file .env");
  const whoami = flag("--whoami");
  if (!whoami && !config.telegram.chatId) throw new Error("Imposta TELEGRAM_CHAT_ID (usa `npm run bot -- --whoami` per scoprirlo)");
  console.log(whoami ? "Scrivi un messaggio al bot: stamperò il tuo chat id." : "🤖 Bot in ascolto. Comandi: /brief, /azioni");

  let lastBriefDay = "";
  if (opts.schedule) {
    setInterval(() => {
      const now = new Date();
      const today = isoDay(now);
      if (now.getHours() === config.briefHour && lastBriefDay !== today) {
        lastBriefDay = today;
        runBrief({ demo: opts.demo, ai: true, send: true }).catch((e) => console.error("Brief fallito:", e));
      }
    }, 60_000);
    console.log(`⏰ Brief automatico ogni giorno alle ${config.briefHour}:00 (${process.env.TZ ?? "ora di sistema"}).`);
  }

  let offset = 0;
  for (;;) {
    let updates;
    try {
      updates = await getUpdates(offset);
    } catch (e) {
      console.error((e as Error).message);
      await new Promise((r) => setTimeout(r, 5000));
      continue;
    }
    for (const u of updates) {
      offset = u.update_id + 1;
      const chatId = String(u.message?.chat.id ?? u.callback_query?.message?.chat.id ?? "");
      if (whoami) {
        if (u.message) console.log(`TELEGRAM_CHAT_ID=${chatId}`);
        continue;
      }
      if (chatId !== config.telegram.chatId) continue; // solo il proprietario può comandare l'agente

      try {
        if (u.message?.text?.startsWith("/brief")) {
          await sendMessage("⏳ Leggo i dati dell'account…");
          await runBrief({ demo: opts.demo, ai: !flag("--no-ai"), send: true });
        } else if (u.message?.text?.startsWith("/azioni")) {
          const list = pendingProposals();
          await sendMessage(list.length ? list.map((p) => `• ${esc(p.action.label)}`).join("\n") : "Nessuna azione in attesa.");
        } else if (u.callback_query?.data) {
          const [verb, id] = u.callback_query.data.split(":");
          const res = verb === "ok" ? await executeProposal(id) : rejectProposal(id);
          await answerCallback(u.callback_query.id, res.message);
          if (u.callback_query.message) await clearButtons(Number(chatId), u.callback_query.message.message_id).catch(() => {});
          await sendMessage(esc(res.message));
          if (verb === "ok" && res.ok && res.message.startsWith("✅")) {
            setTimeout(async () => {
              const check = await verifyProposal(id);
              if (check) await sendMessage(esc(check));
            }, VERIFY_AFTER_MS);
          }
        }
      } catch (e) {
        console.error(e);
        await sendMessage(`⚠️ Errore: ${esc((e as Error).message)}`).catch(() => {});
      }
    }
  }
}

async function main() {
  switch (cmd) {
    case "brief":
      return runBrief({ demo, ai: !flag("--no-ai"), send: !flag("--no-send") });
    case "approve":
    case "reject":
      for (const id of positional.slice(1)) {
        const r = cmd === "approve" ? await executeProposal(id) : rejectProposal(id);
        console.log(r.message);
      }
      return;
    case "pending": {
      const list = pendingProposals();
      if (!list.length) console.log("Nessuna azione in attesa.");
      for (const p of list) console.log(`${p.action.id}\t${p.action.label}`);
      return;
    }
    case "conversioni": {
      const rows = await listActionTypes();
      const chosen = new Set(config.rules.conversionActions);
      console.log("Eventi registrati negli ultimi 30 giorni (✓ = conteggiato come conversione):\n");
      for (const r of rows) console.log(`${chosen.has(r.type) ? "✓" : " "} ${String(r.count).padStart(7)}  ${r.type}`);
      console.log("\nMetti in CONVERSION_ACTIONS quelli che per te sono un contatto vero.");
      return;
    }
    case "bot":
      return bot({ demo, schedule: false });
    case "run":
      return bot({ demo, schedule: true });
    default:
      console.log(`Uso:
  brief [--demo [--incident]] [--no-ai] [--no-send]
                                         genera il brief (e lo invia su Telegram se configurato)
  conversioni                            mostra gli eventi presenti nell'account (per scegliere CONVERSION_ACTIONS)
  pending                                elenca le azioni in attesa di approvazione
  approve <id...> | reject <id...>       approva o ignora azioni da terminale
  bot [--demo] [--whoami]                bot Telegram: pulsanti Approva/Ignora, /brief, /azioni
  run [--demo]                           bot + brief automatico ogni giorno alle BRIEF_HOUR

Aggiungi --client <nome> per usare la configurazione in clients/<nome>/ (es. --client blumm).`);
  }
}

main().catch((e) => {
  console.error(`❌ ${(e as Error).message}`);
  process.exit(1);
});
