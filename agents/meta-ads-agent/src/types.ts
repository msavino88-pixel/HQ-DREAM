export interface AdStats {
  adId: string;
  adName: string;
  adsetId: string;
  adsetName: string;
  campaignName: string;
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  conversions: number;
  frequency: number;
  ctr: number; // %
  cpm: number;
}

export interface AdsetInfo {
  id: string;
  name: string;
  status: string;
  /** Budget giornaliero in unità minime (centesimi). null = budget a livello campagna (CBO) o lifetime */
  dailyBudgetMinor: number | null;
}

export interface DailyPoint {
  date: string;
  spend: number;
  conversions: number;
}

export interface Snapshot {
  accountId: string;
  accountName: string;
  currency: string;
  window: { current: [string, string]; previous: [string, string] };
  current: AdStats[];
  previous: AdStats[];
  daily: DailyPoint[];
  adsets: AdsetInfo[];
  /** Inserzioni attive ora: solo queste possono ricevere azioni */
  activeAdIds: string[];
  demo: boolean;
}

export type ActionType = "pause_ad" | "set_adset_budget";

export interface ProposedAction {
  id: string;
  type: ActionType;
  targetId: string;
  targetName: string;
  /** Solo per set_adset_budget, in unità minime */
  fromBudgetMinor?: number;
  toBudgetMinor?: number;
  label: string;
}

export type Severity = "critical" | "high" | "medium" | "info";

export interface Finding {
  kind: "tracking" | "waste" | "fatigue" | "winner" | "underperformer" | "cpa_spike";
  severity: Severity;
  title: string;
  detail: string;
  action?: ProposedAction;
}

export interface Totals {
  spend: number;
  conversions: number;
  cpa: number | null;
  ctr: number;
}

export interface Analysis {
  snapshot: Snapshot;
  totals: { current: Totals; previous: Totals };
  findings: Finding[];
}

export interface Brief {
  headline: string;
  situation: string;
  points: { title: string; text: string }[];
  recommended: { actionId: string; why: string }[];
  watch: string[];
  generatedBy: "ai" | "template";
}
