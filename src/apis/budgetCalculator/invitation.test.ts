import { expect, it } from "vitest";
import { parseInvitation, parsePaidInvitation } from "./invitation";

it("청첩장의 띄어쓰기와 만 원 단위를 처리한다", () => {
  expect(parseInvitation("결 혼 식\n신랑 김 민 수\n신부 이지은\n축의금 10만 원"))
    .toEqual({ name: "김민수 결혼식", type: "축의금", amount: "100000" });
});

it("부고에서 고인과 조의금을 읽는다", () => {
  expect(parseInvitation("[부고] 故 박영희 님 별세\n조의금: 50,000원"))
    .toEqual({ name: "박영희 장례식", type: "조의금", amount: "50000" });
});

it("돌잔치 안내의 식대나 계좌번호를 금액으로 사용하지 않는다", () => {
  expect(parseInvitation("서윤이의 첫돌\n식대 60,000원\n축의금 123-456-789"))
    .toEqual({ name: "서윤이 돌잔치", type: "돌잔치", amount: "" });
});

it("유효하지 않은 금액이나 모르는 행사를 임의로 채우지 않는다", () => {
  expect(parseInvitation("결혼식 축의금 100000001원")?.amount).toBe("");
  expect(parseInvitation("입장료 15000원")).toBeNull();
});

it("보낸 마음에는 행사명을 빼고 이름과 명시된 항목만 채운다", () => {
  expect(parsePaidInvitation("신랑 김 민 수\n2026년 9월 6일\n축의금 10만원\n관계: 친구"))
    .toEqual({ name: "김민수", date: "2026-09-06", type: "축의금", amount: 100000, relation: "친구" });
  expect(parsePaidInvitation("서윤의 첫돌\n2026.11.2\n식대 50000원"))
    .toEqual({ name: "서윤", type: "돌잔치", date: "2026-11-02" });
});

it("날짜가 여러 개이거나 잘못된 경우 기존 날짜를 유지한다", () => {
  expect(parsePaidInvitation("부고\n2026/10/12\n발인 2026/10/14")).toEqual({ type: "조의금" });
  expect(parsePaidInvitation("청첩장 2026-02-29")).toEqual({ type: "축의금" });
});
