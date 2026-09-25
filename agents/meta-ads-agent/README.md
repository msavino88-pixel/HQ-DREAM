# Meta Ads Agent

Agente AI che ogni mattina legge il tuo account Meta Ads, trova cosa è cambiato e ti propone azioni da approvare con un tocco su Telegram.

```
Meta Marketing API ──► regole deterministiche ──► Claude scrive il brief ──► Telegram
 (ultimi 14 giorni)     spreco · fatica · vincenti     (sceglie solo tra le       [✅ Approva] [❌ Ignora]
                        tracking rotto · CPA           azioni già validate)              │
                                                                                          ▼
                                                    guardrail nel codice ◄── esecuzione su Meta ──► verifica dopo 60'
```

## Cosa fa

| Rilevamento | Regola | Azione proposta |
|---|---|---|
| Tracking rotto | Ieri spesa normale e 0 conversioni, quando la media è ≥ 2/giorno | Nessuna: blocca le altre azioni finché non verifichi |
| CPA in salita | CPA account 7gg > +30% vs settimana precedente | Alert |
| Spreco | Inserzione con spesa ≥ 1,5× CPA obiettivo e 0 conversioni | Pausa inserzione |
| Fatica creativa | Frequenza ≥ 3, CTR −25% e CPA peggiorato | Pausa (se sopra obiettivo) + nuova variante |
| Vincente | CPA ≤ 70% dell'obiettivo con ≥ 3 conversioni | Budget ad set +20% |
| Sotto obiettivo | CPA > 2× obiettivo | Pausa inserzione |

**Guardrail (nel codice, non nel prompt):** mai eliminare, solo pausa. Il budget cambia al massimo del ±`MAX_BUDGET_CHANGE_PCT`. Lo stato viene riletto da Meta prima di agire. Le proposte scadono dopo 48 ore. Il bot risponde solo al tuo `TELEGRAM_CHAT_ID`. Con `LIVE_ACTIONS=false` (default) tutto viene simulato. Ogni azione è registrata in `data/actions.log`.

## Prova subito (2 minuti, senza account)

```bash
cd agents/meta-ads-agent
npm install
npm run demo -- --no-ai              # account finto, brief da template
npm run demo -- --incident --no-ai   # scenario "tracking rotto"
npm run pending                      # azioni in attesa
npm run approve -- <id>              # approva da terminale (simulato)
```

## Clienti (multi-account)

Ogni cliente ha la sua cartella in `clients/<nome>/`:
- `.env`: il token e l'ad account del cliente, la chat Telegram, il CPA obiettivo e le conversioni;
- `context.md`: il "mini Brain", cioè le regole di business che l'AI rispetta.

Le chiavi comuni (Anthropic, bot Telegram) possono stare nel `.env` principale. Aggiungi `--client <nome>` a qualsiasi comando: i dati finiscono in `data/<nome>/`.

```bash
npm run demo -- --client blumm --no-ai         # demo Blumm
npm run conversioni -- --client blumm          # quali eventi registra l'account
npm start -- --client blumm                    # bot + brief quotidiano per Blumm
```

Per un nuovo cliente: copia `clients/blumm/` in `clients/<nuovo>/` e modifica i due file.

## Setup con dati reali

1. **Chiave Claude**: crea una API key su console.anthropic.com → `ANTHROPIC_API_KEY`.
2. **Token Meta** (consigliato: System User, non scade)
   - Business Manager → Impostazioni → Utenti di sistema → Aggiungi (ruolo Admin).
   - "Assegna risorse" → l'ad account → permesso *Gestisci campagne*.
   - Serve un'app Meta (developers.facebook.com → Crea app → tipo *Business*) collegata al Business Manager.
   - "Genera token" sull'utente di sistema, scegli l'app, spunta `ads_read` e `ads_management` → `META_ACCESS_TOKEN`.
   - ID account (Gestione inserzioni, `act_…`) → `META_AD_ACCOUNT_ID`.
   - Per provare al volo va bene anche un token utente dal Graph API Explorer, ma scade in circa un'ora.
3. **Telegram**: scrivi a @BotFather → `/newbot` → `TELEGRAM_BOT_TOKEN`. Poi manda `/start` al tuo bot e lancia `npm run bot -- --whoami` per leggere il `TELEGRAM_CHAT_ID`.
4. **Regole**: imposta `TARGET_CPA` e `CONVERSION_ACTIONS`. Per vedere quali eventi esistono nell'account usa `npm run conversioni`. I diversi nomi dello stesso lead vengono contati una volta sola; lead e conversazioni WhatsApp invece si sommano. Descrivi il business in `context.md` (per un cliente: `clients/<nome>/context.md`).
5. Copia `.env.example` in `.env` e compila.

```bash
npm run brief -- --no-send   # primo test: legge i dati veri, non invia nulla
npm start                    # bot sempre acceso + brief ogni giorno alle BRIEF_HOUR
```

Comandi Telegram: `/brief` (brief adesso), `/azioni` (azioni in attesa).
Quando il brief ti convince, metti `LIVE_ACTIONS=true`: le approvazioni agiranno davvero su Meta.

## Messa in produzione

Serve un processo sempre acceso: `npm start` su un piccolo VPS, su Railway/Render o con `pm2`. I dati (proposte, log, brief in Markdown) stanno in `data/`.

## Struttura

- `src/meta.ts`: client Graph API (insights, ad set, pausa, budget)
- `src/analyze.ts`: regole e azioni proposte
- `src/brief.ts`: brief con Claude (structured output), con template di ripiego senza AI
- `src/actions.ts`: esecuzione con guardrail e verifica
- `src/telegram.ts`, `src/cli.ts`: bot, scheduler, comandi
- `src/demo.ts`: account demo con un caso per ogni regola
