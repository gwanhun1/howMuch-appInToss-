// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ButtonHTMLAttributes } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Notification } from "@apps-in-toss/web-framework";
import { EventReminderOption } from "./EventReminderOption";

vi.mock("@apps-in-toss/web-framework", () => ({
  Notification: { requestAgreement: Object.assign(vi.fn(), { isSupported: () => true }) },
}));

vi.mock("@toss/tds-mobile", () => ({
  Button: ({ disabled, onClick, children }: ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button type="button" disabled={disabled} onClick={onClick}>{children}</button>
  ),
  Text: "span",
  useToast: () => ({ openToast: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("경조사 알림 동의", () => {
  it("등록된 캠페인 동의가 확인된 뒤에만 알림을 신청한다", () => {
    const release = vi.fn();
    const update = vi.fn();
    const request = vi.mocked(Notification.requestAgreement).mockReturnValue(release);
    render(<EventReminderOption enabled={false} canEnable onChange={update} />);

    fireEvent.click(screen.getByRole("button", { name: "알림 받기" }));
    const first = request.mock.calls[0][0];
    expect(first.options.templateCode).toBe("howmuch-ledger-event-reminder");
    expect(update).not.toHaveBeenCalled();
    act(() => first.onEvent({ type: "agreementRejected" }));
    expect(update).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "알림 받기" }));
    act(() => request.mock.calls[1][0].onEvent({ type: "alreadyAgreed" }));
    expect(update).toHaveBeenCalledExactlyOnceWith(true);
    expect(release).toHaveBeenCalledTimes(2);
  });
});
