// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TDSMobileAITProvider } from "@toss/tds-mobile-ait";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AmountInputPage } from "../../pages/AmountInputPage";
import { useRecordStore } from "../../stores/useRecordStore";
import type { MoneyRecord } from "../../types/record";
import { RecordFormBottomSheet } from "./RecordFormBottomSheet";

const source: MoneyRecord = {
  id: "saved-record",
  mode: "paid",
  name: "김민수",
  type: "축의금",
  amount: 100000,
  relation: "친구",
  date: "2025-10-01",
  profileIcon: "icon-face-cap",
  isFavorite: true,
};

function RecordFormFlow() {
  const {
    currentPage, editingRecord, isRecordFormOpen, setEditingRecord,
    closeRecordForm, openAmountInput, closeAmountInput,
  } = useRecordStore();
  return (
    <>
      {currentPage === "amountInput" && editingRecord && (
        <AmountInputPage
          value={editingRecord.amount}
          onBack={closeAmountInput}
          onSave={(amount) => {
            setEditingRecord({ ...editingRecord, amount });
            closeAmountInput();
          }}
        />
      )}
      <RecordFormBottomSheet
        open={isRecordFormOpen}
        record={null}
        onClose={closeRecordForm}
        onOpenAmountInput={openAmountInput}
        onHome={closeRecordForm}
      />
    </>
  );
}

afterEach(() => {
  cleanup();
  useRecordStore.setState(useRecordStore.getInitialState());
  vi.unstubAllGlobals();
});

describe("받은 마음 내역 불러오기", () => {
  it("이름으로 과거 내역을 찾아 초안을 채우고, 수정한 값으로 새 기록을 저장한다", async () => {
    vi.stubGlobal("__appsInTossConstants", {
      safeAreaInsets: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    vi.stubGlobal("ResizeObserver", class {
      observe() {}
      unobserve() {}
      disconnect() {}
    });
    const addRecord = vi.fn<(record: MoneyRecord) => Promise<void>>().mockResolvedValue(undefined);
    useRecordStore.setState({
      currentMode: "received",
      records: [
        source,
        ...Array.from({ length: 5 }, (_, index): MoneyRecord => ({
          ...source,
          id: `recent-${index}`,
          name: `최근 기록 ${index}`,
          mode: "received",
          date: "2026-01-01",
        })),
      ],
      addRecord,
    });
    useRecordStore.getState().startAddingRecord();
    const draft = useRecordStore.getState().editingRecord!;

    render(
      <TDSMobileAITProvider>
        <RecordFormFlow />
      </TDSMobileAITProvider>,
    );

    fireEvent.click(await screen.findByText("저장된 내역 불러오기"));
    expect(screen.queryByText("김민수 · 100,000원")).toBeNull();
    const search = screen.getByPlaceholderText("이름으로 검색");
    fireEvent.change(search, { target: { value: "없는 이름" } });
    expect(screen.getByRole("status").textContent).toBe("일치하는 내역이 없어요");
    fireEvent.change(search, { target: { value: "민수".normalize("NFD") } });
    fireEvent.click(screen.getByText("김민수 · 100,000원"));

    expect(useRecordStore.getState().editingRecord).toEqual({
      ...draft,
      name: source.name,
      type: source.type,
      amount: source.amount,
      relation: source.relation,
    });
    expect(addRecord).not.toHaveBeenCalled();
    fireEvent.change(screen.getByPlaceholderText("누구에게?"), { target: { value: "김민수 가족" } });
    fireEvent.click(screen.getByText("100,000원"));
    expect(screen.getByDisplayValue("100000")).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "15만" }));
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    expect(screen.getByText("150,000원")).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "저장" }));
    await waitFor(() => {
      expect(addRecord).toHaveBeenCalledOnce();
      expect(addRecord).toHaveBeenCalledWith(expect.objectContaining({
        id: draft.id,
        mode: "received",
        name: "김민수 가족",
        amount: 150000,
      }));
      expect(useRecordStore.getState().records[0]).toBe(source);
    });
  });
});
