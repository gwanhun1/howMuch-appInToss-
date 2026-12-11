import { describe, expect, it } from "vitest";
import { canScheduleEventReminder, getEventReminderWindow } from "./eventReminder";

describe("경조사 알림 날짜", () => {
  it("한국 시간 자정과 연도 경계를 기준으로 내일 날짜를 구한다", () => {
    expect(getEventReminderWindow(new Date("2026-12-31T14:59:59Z"))).toEqual({
      eventDate: "2027-01-01", hour: 23,
    });
    expect(getEventReminderWindow(new Date("2026-12-31T15:00:00Z"))).toEqual({
      eventDate: "2027-01-02", hour: 0,
    });
  });

  it("예약 당일 오전 9시가 지나면 다음 날짜부터 신청할 수 있다", () => {
    expect(canScheduleEventReminder("2026-12-12", new Date("2026-12-10T23:59:59Z"))).toBe(true);
    const cutoff = new Date("2026-12-11T00:00:00Z");
    expect(canScheduleEventReminder("2026-12-12", cutoff)).toBe(false);
    expect(canScheduleEventReminder("2026-12-13", cutoff)).toBe(true);
    expect(canScheduleEventReminder("2027-02-30", cutoff)).toBe(false);
  });
});
