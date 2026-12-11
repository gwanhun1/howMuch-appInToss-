import { describe, expect, it } from "vitest";
import { MAX_RECORD_CSV_ROWS, parseRecordCsv } from "./recordCsv";

describe("기록 CSV 변환", () => {
  it("UTF-8 BOM, 열 순서, 쉼표가 있는 금액 및 선택 항목을 처리한다", () => {
    expect(parseRecordCsv('\uFEFF금액,날짜,이름,관계\r\n"100,000",2024-02-29,"김,민수",학교 친구'))
      .toEqual([{ amount: 100000, date: "2024-02-29", name: "김,민수", relation: "학교 친구" }]);
    expect(parseRecordCsv("이름,금액\n김예시,50000")).toEqual([{ name: "김예시", amount: 50000 }]);
  });

  it.each([
    ["이름,금액\n김예시,100,000", "열 개수"],
    ['이름,금액\n김예시,"1,00"', "1억 원"],
    ["이름,금액,날짜\n김예시,50000,2026-02-29", "날짜"],
    ["이름,금액,카테고리\n김예시,50000,전체", "카테고리"],
    ["이름,금액,금액\n김예시,10,100", "각각 하나씩"],
    [`이름,금액${"\n김예시,50000".repeat(MAX_RECORD_CSV_ROWS + 1)}`, "1~25개"],
  ])("파일의 잘못된 값을 보고한다", (text, message) => {
    expect(() => parseRecordCsv(text)).toThrow(message);
  });
});
