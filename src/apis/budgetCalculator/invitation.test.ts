import { expect, it } from "vitest";
import { parseInvitation } from "./invitation";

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
