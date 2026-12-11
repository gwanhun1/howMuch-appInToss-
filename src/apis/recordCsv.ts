import { parseExpenseAmount } from "@/apis/budgetCalculator";
import { isValidRecordDate, MAX_CSV_BYTES, MAX_WEDDING_GUESTS, parseCsv } from "@/apis/weddingLedger";
import { isRecordType } from "@/constants/category";
import type { MoneyRecord } from "@/types/record";

export const MAX_RECORD_CSV_ROWS = MAX_WEDDING_GUESTS;
export { MAX_CSV_BYTES };

export const EXAMPLE_RECORD_CSV = "이름,금액,카테고리,관계,날짜\n김예시,50000,축의금,친구,2026-12-01";

export type RecordCsvDraft = Pick<MoneyRecord, "name" | "amount"> &
  Partial<Pick<MoneyRecord, "type" | "relation" | "date">>;

export function parseRecordCsv(text: string): RecordCsvDraft[] {
  if (new TextEncoder().encode(text).byteLength > MAX_CSV_BYTES) {
    throw new Error("CSV 파일은 100KB 이하로 불러올 수 있어요.");
  }
  const [header = [], ...rows] = parseCsv(text);
  const columns = header.map((value) => value.trim());
  const nameIndex = columns.indexOf("이름");
  const amountIndex = columns.indexOf("금액");
  const typeIndex = columns.indexOf("카테고리");
  const relationIndex = columns.indexOf("관계");
  const dateIndex = columns.indexOf("날짜");
  if (nameIndex === -1 || amountIndex === -1 || new Set(columns).size !== columns.length) {
    throw new Error("CSV 첫 줄에 이름과 금액 열을 각각 하나씩 넣어주세요.");
  }
  if (!rows.length || rows.length > MAX_RECORD_CSV_ROWS) {
    throw new Error(`CSV에는 기록을 1~${MAX_RECORD_CSV_ROWS}개 넣어주세요.`);
  }
  return rows.map((row, index) => {
    const name = row[nameIndex]?.trim() ?? "";
    const rawAmount = row[amountIndex]?.trim() ?? "";
    const amount = parseExpenseAmount(/^\d{1,3}(,\d{3})+$/.test(rawAmount)
      ? rawAmount.replace(/,/g, "")
      : rawAmount);
    const type = row[typeIndex]?.trim();
    const relation = row[relationIndex]?.trim();
    const date = row[dateIndex]?.trim();
    const location = `${index + 1}번째 기록의`;
    if (row.length !== columns.length) throw new Error(`${location} 열 개수를 확인해주세요. 쉼표가 있는 금액은 큰따옴표로 감싸주세요.`);
    if (!name || name.length > 20 || /[\r\n]/.test(name)) throw new Error(`${location} 이름을 한 줄로 1~20자 입력해주세요.`);
    if (amount === null) throw new Error(`${location} 금액은 1원부터 1억 원 사이로 입력해주세요.`);
    if (type && !isRecordType(type)) throw new Error(`${location} 카테고리를 축의금, 조의금, 돌잔치, 용돈 중에서 입력해주세요.`);
    if (relation && (relation.length > 50 || /[\r\n]/.test(relation))) throw new Error(`${location} 관계를 한 줄로 50자 이내로 입력해주세요.`);
    if (date && !isValidRecordDate(date)) throw new Error(`${location} 날짜를 YYYY-MM-DD 형식으로 입력해주세요.`);
    return {
      name,
      amount,
      ...(isRecordType(type) ? { type } : {}),
      ...(relation ? { relation } : {}),
      ...(date ? { date } : {}),
    };
  });
}
