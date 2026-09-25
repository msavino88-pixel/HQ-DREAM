import { daysAgo, isoDay, windows } from "./dates.js";
import type { AdStats, Snapshot } from "./types.js";

/** Account finto ma realistico: contiene di proposito un caso per ogni regola. */
function ad(
  id: string,
  name: string,
  adset: [string, string],
  p: { spend: number; conv: number; impr: number; freq: number; ctr: number },
): AdStats {
  const reach = Math.round(p.impr / p.freq);
  return {
    adId: id,
    adName: name,
    adsetId: adset[0],
    adsetName: adset[1],
    campaignName: adset[0] === "2004" ? "HoReCa – Sopralluogo" : "Casa – Sopralluogo gratuito",
    spend: p.spend,
    impressions: p.impr,
    reach,
    clicks: Math.round((p.impr * p.ctr) / 100),
    conversions: p.conv,
    frequency: p.freq,
    ctr: p.ctr,
    cpm: (p.spend / p.impr) * 1000,
  };
}

const LAL: [string, string] = ["2001", "Lookalike 1% clienti Blumm"];
const INT: [string, string] = ["2002", "Interessi casa & benessere – Sardegna"];
const RTG: [string, string] = ["2003", "Retargeting sito + test 30gg"];
const HOR: [string, string] = ["2004", "HoReCa – Titolari bar e ristoranti"];

export function demoSnapshot(opts: { incident?: boolean } = {}): Snapshot {
  const previous = [
    ad("3001", "Video UGC – Famiglia senza bottiglie", LAL, { spend: 420, conv: 21, impr: 38000, freq: 2.1, ctr: 1.8 }),
    ad("3002", "Carosello Design in cucina", INT, { spend: 150, conv: 4, impr: 21000, freq: 1.6, ctr: 0.9 }),
    ad("3003", "Statico – Fai il test gratuito", RTG, { spend: 190, conv: 13, impr: 9000, freq: 2.4, ctr: 2.3 }),
    ad("3004", "Reel – Caffè perfetto con acqua osmotizzata", HOR, { spend: 300, conv: 13, impr: 41000, freq: 1.4, ctr: 1.2 }),
    ad("3005", "Carosello HoReCa – Addio casse d'acqua", HOR, { spend: 120, conv: 3, impr: 17000, freq: 1.3, ctr: 0.8 }),
  ];
  const current = [
    ad("3001", "Video UGC – Famiglia senza bottiglie", LAL, { spend: 460, conv: 12, impr: 36000, freq: 3.8, ctr: 1.1 }),
    ad("3002", "Carosello Design in cucina", INT, { spend: 190, conv: 0, impr: 24000, freq: 1.9, ctr: 0.6 }),
    ad("3003", "Statico – Fai il test gratuito", RTG, { spend: 210, conv: 17, impr: 9500, freq: 2.6, ctr: 2.4 }),
    ad("3004", "Reel – Caffè perfetto con acqua osmotizzata", HOR, { spend: 320, conv: 14, impr: 43000, freq: 1.5, ctr: 1.2 }),
    ad("3005", "Carosello HoReCa – Addio casse d'acqua", HOR, { spend: 150, conv: 2, impr: 19000, freq: 1.4, ctr: 0.7 }),
  ];

  // Con --incident ieri ha spesa normale ma 0 conversioni → scatta l'allarme tracking.
  const convs = [5, 6, 4, 6, 5, 7, 6, 7, 8, 7, 7, 8, 8, opts.incident ? 0 : 7];
  const daily = convs.map((c, i) => ({
    date: isoDay(daysAgo(14 - i)),
    spend: [175, 180, 170, 185, 178, 190, 182, 190, 196, 188, 192, 195, 190, 189][i],
    conversions: c,
  }));

  return {
    accountId: "act_demo",
    accountName: "Blumm – Acqua depurata (demo)",
    currency: "EUR",
    window: windows(),
    current,
    previous,
    daily,
    adsets: [
      { id: LAL[0], name: LAL[1], status: "ACTIVE", dailyBudgetMinor: 6500 },
      { id: INT[0], name: INT[1], status: "ACTIVE", dailyBudgetMinor: 2500 },
      { id: RTG[0], name: RTG[1], status: "ACTIVE", dailyBudgetMinor: 3000 },
      { id: HOR[0], name: HOR[1], status: "ACTIVE", dailyBudgetMinor: 6000 },
    ],
    activeAdIds: current.map((a) => a.adId),
    demo: true,
  };
}
