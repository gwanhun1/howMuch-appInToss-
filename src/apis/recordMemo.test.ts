import { expect, it } from "vitest";
import { parseRecordMemo } from "./recordMemo";

it("행사명 없이 메모 한 줄에서 이름, 날짜, 금액을 찾는다", () => {
  expect(parseRecordMemo("김민수 100,000원 2026.12.18")).toEqual({
    name: "김민수", amount: 100000, date: "2026-12-18",
  });
  expect(parseRecordMemo("2026/3/2 이지수 50000")).toEqual({
    name: "이지수", amount: 50000, date: "2026-03-02",
  });
});

it("관계와 행사, 만원 단위, 조사와 줄바꿈을 읽는다", () => {
  expect(parseRecordMemo("2026년 4월 5일 친구 김민수에게 결혼식 축의금 10만 원 보냄")).toEqual({
    name: "김민수", date: "2026-04-05", relation: "친구", type: "축의금", amount: 100000,
  });
  expect(parseRecordMemo("이름: 이지수\n금액: 5만원\n관계: 동료\n상황: 조의금")).toEqual({
    name: "이지수", amount: 50000, relation: "동료", type: "조의금",
  });
  expect(parseRecordMemo("서윤이의 첫돌 15만")).toEqual({name:"서윤이",type:"돌잔치",amount:150000});
});

it("잘못된 날짜, 연락처, 계좌, 식대와 모호한 값은 채우지 않는다", () => {
  expect(parseRecordMemo("김민수 용돈 2026-02-30 010-1234-5678 계좌 12345678")).toEqual({name:"김민수",type:"용돈"});
  expect(parseRecordMemo("김민수 결혼식 식대 60,000원")).toEqual({name:"김민수",type:"축의금"});
  expect(parseRecordMemo("김민수 5만원 박영희 10만원")).toEqual({});
  expect(parseRecordMemo("결혼식 2026.5.3 2026.5.9")).toEqual({type:"축의금"});
  expect(parseRecordMemo("010-1234-5678")).toEqual({});
});

it("쉼표로 구분한 메모와 첫 생일 안내를 처리한다", () => {
  expect(parseRecordMemo("김민수,100,000원,2026-12-18")).toEqual({
    name: "김민수", amount: 100000, date: "2026-12-18",
  });
  expect(parseRecordMemo("서윤의 첫 생일 10만원")).toEqual({ name: "서윤", type: "돌잔치", amount: 100000 });
});

it("두 자리 연도는 보완하고 연도가 없으면 날짜를 추측하지 않는다", () => {
  expect(parseRecordMemo("26.12.18 이지수 10만원").date).toBe("2026-12-18");
  expect(parseRecordMemo("12월 18일 이지수 10만원").date).toBeUndefined();
});
