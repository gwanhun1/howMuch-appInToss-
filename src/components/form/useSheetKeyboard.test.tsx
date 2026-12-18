// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useSheetKeyboard } from "./useSheetKeyboard";

function Sheet() {
  useSheetKeyboard(true, "sheet");
  return (
    <div className="sheet" data-testid="sheet">
      <div className="sheet">
        <div className="bottom-sheet--container" data-testid="scroll">
          <input aria-label="이름" />
          <textarea />
          <input type="checkbox" aria-label="항목 선택" />
          <input type="date" aria-label="날짜" />
        </div>
      </div>
    </div>
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("iOS에서 바깥 레이어만 화면 이동량에 맞추고 포커스를 잃으면 복원한다", async () => {
  const viewport = Object.assign(new EventTarget(), { height: 771, offsetTop: 0 });
  vi.stubGlobal("visualViewport", viewport);
  render(<Sheet />);
  const sheet = screen.getByTestId("sheet");
  act(() => screen.getByLabelText("이름").focus());
  await waitFor(() => expect(sheet.dataset.editing).toBe("true"));
  expect(sheet.firstElementChild?.hasAttribute("data-editing")).toBe(false);
  viewport.height = 368;
  viewport.offsetTop = 260;
  viewport.dispatchEvent(new Event("resize"));
  await waitFor(() => expect(sheet.style.getPropertyValue("--record-pan")).toBe("260px"));
  viewport.offsetTop = 403;
  viewport.dispatchEvent(new Event("scroll"));
  await waitFor(() => expect(sheet.style.getPropertyValue("--record-pan")).toBe("403px"));
  viewport.height = 771;
  viewport.offsetTop = 0;
  viewport.dispatchEvent(new Event("resize"));
  await waitFor(() => expect(sheet.dataset.editing).toBeUndefined());
  expect(document.activeElement).toBe(screen.getByLabelText("이름"));
  viewport.height = 368;
  viewport.dispatchEvent(new Event("resize"));
  await waitFor(() => expect(sheet.dataset.editing).toBe("true"));
  act(() => screen.getByLabelText("항목 선택").focus());
  await waitFor(() => expect(sheet.dataset.editing).toBeUndefined());
  act(() => screen.getByLabelText("날짜").focus());
  await waitFor(() => expect(sheet.dataset.editing).toBeUndefined());
  expect(sheet.style.getPropertyValue("--record-pan")).toBe("");
});

it("아래쪽 입력칸은 시트 내부에서 스크롤하고 반복 이벤트로 밀리지 않는다", async () => {
  vi.stubGlobal("visualViewport", undefined);
  vi.stubGlobal("innerHeight", 368);
  render(<Sheet />);
  const area = screen.getByTestId("scroll");
  const field = screen.getAllByRole("textbox")[1];
  area.getBoundingClientRect = () => new DOMRect(0, 120, 360, 540);
  field.getBoundingClientRect = () => new DOMRect(0, 598 - area.scrollTop, 320, 44);
  act(() => field.focus());
  await waitFor(() => expect(field.getBoundingClientRect().bottom).toBe(344));
  window.dispatchEvent(new Event("resize"));
  await act(async () => { await new Promise(resolve => requestAnimationFrame(resolve)); });
  expect(field.getBoundingClientRect().bottom).toBe(344);
});
