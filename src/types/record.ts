export type RecordMode = "paid" | "received";
export type RecordBatchSaveMethod = "wedding_ledger" | "csv_import";

export type RecordType = "용돈" | "축의금" | "조의금" | "돌잔치";

export interface MoneyRecord {
  id: string;
  mode: RecordMode;
  name: string;
  profileIcon: string;
  type: RecordType | null;
  amount: number;
  relation: string;
  date: string;
  eventReminderDate?: string | null;
  isFavorite?: boolean;
  createdAt?: string;
}

export type GuidedRecordDraft = Pick<MoneyRecord, "name" | "type" | "relation" | "amount">;
