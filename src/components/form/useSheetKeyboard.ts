import { useEffect } from "react";

// WKWebView는 키보드를 열 때 고정 레이어도 함께 스크롤한다.
// 키보드 높이를 추정하지 않고, 시트를 보이는 영역의 위쪽에 붙인다.
export function useSheetKeyboard(open: boolean, sheetClass: string) {
  useEffect(() => {
    if (!open) return;
    const viewport = window.visualViewport;
    let frame = 0;
    let restingHeight = viewport?.height ?? window.innerHeight;
    let restingWidth = window.innerWidth;
    let contracted = false;
    let activeSheet: HTMLElement | undefined;

    const reset = () => {
      activeSheet?.removeAttribute("data-editing");
      activeSheet?.style.removeProperty("--record-pan");
      activeSheet = undefined;
    };
    const align = () => {
      const height = viewport?.height ?? window.innerHeight;
      if (restingWidth !== window.innerWidth) {
        restingWidth = window.innerWidth;
        restingHeight = height;
        contracted = false;
      }
      if (height < restingHeight - 1) contracted = true;
      // iOS 완료 버튼으로 키보드만 닫으면 activeElement가 그대로 남기도 한다.
      if (contracted && height >= restingHeight - 1) {
        reset();
        return;
      }
      const field = document.activeElement;
      // TDS는 바깥 고정 레이어와 안쪽 시트에 같은 클래스를 적용한다.
      const sheet = document.querySelector<HTMLElement>(`.${sheetClass}`);
      if (!sheet || !field || !sheet.contains(field) ||
          !field.matches("textarea, input:not([type]), input[type=text], input[type=search], input[type=tel], input[type=email], input[type=url]")) {
        reset();
        return;
      }
      activeSheet = sheet;
      sheet.dataset.editing = "true";
      sheet.style.setProperty("--record-pan", `${Math.max(0, viewport?.offsetTop ?? 0)}px`);

      // 긴 CSV 양식 등은 문서 전체 대신 시트의 내용만 스크롤한다.
      const content = field.closest<HTMLElement>(".bottom-sheet--container");
      if (!content) return;
      const bounds = content.getBoundingClientRect();
      const rect = field.getBoundingClientRect();
      const bottom = Math.min(bounds.bottom, viewport?.height ?? window.innerHeight) - 24;
      const overflow = rect.bottom - bottom;
      if (overflow > 0 || rect.top < bounds.top) {
        content.scrollTop += Math.min(overflow, rect.top - bounds.top - 4);
      }
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(align);
    };
    const onFocus = () => {
      if (!activeSheet) {
        restingHeight = Math.max(restingHeight, viewport?.height ?? window.innerHeight);
        contracted = false;
      }
      schedule();
    };
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", schedule);
    viewport?.addEventListener("scroll", schedule);
    viewport?.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      reset();
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", schedule);
      viewport?.removeEventListener("scroll", schedule);
      viewport?.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [open, sheetClass]);
}
