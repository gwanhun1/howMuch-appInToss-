// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TDSMobileAITProvider } from "@toss/tds-mobile-ait";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

beforeEach(() => {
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
});

describe("받은 마음 내역 불러오기", () => {
  it("이름으로 과거 내역을 찾아 초안을 채우고, 수정한 값으로 새 기록을 저장한다", async () => {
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

    fireEvent.click(await screen.findByText("자동 입력"));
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
    fireEvent.change(screen.getByPlaceholderText("누구에게서?"), { target: { value: "김민수 가족" } });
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

describe("기록 추가 CSV 불러오기", () => {
  it("보낸 돈 CSV의 두 기록을 채우고, 행을 오가며 수정한 내용을 한 번에 저장한다", async () => {
    const addRecords = vi.fn().mockResolvedValue(undefined);
    useRecordStore.setState({ currentMode: "paid", addRecords });
    useRecordStore.getState().startAddingRecord();
    render(<TDSMobileAITProvider><RecordFormFlow /></TDSMobileAITProvider>);

    fireEvent.click(await screen.findByText("자동 입력"));
    fireEvent.click(await screen.findByText("CSV 파일로 불러오기"));
    const csv = '\uFEFF이름,금액,카테고리,관계,날짜\r\n김민수,"100,000",축의금,학교 동기,2026-10-01\r\n이지수,50000,조의금,,';
    const bytes = new TextEncoder().encode(csv);
    const file = Object.assign(new File([csv], "경조사.csv", { type: "text/csv" }), {
      arrayBuffer: async () => bytes.buffer,
    });
    fireEvent.change(screen.getByLabelText("CSV 기록 파일"), { target: { files: [file] } });

    const name = await screen.findByDisplayValue("김민수");
    expect(screen.getByDisplayValue("학교 동기")).toBeTruthy();
    expect(screen.getByDisplayValue("2026-10-01")).toBeTruthy();
    expect(addRecords).not.toHaveBeenCalled();
    fireEvent.change(name, { target: { value: "김민수 가족" } });
    const select = screen.getByLabelText<HTMLSelectElement>("확인할 기록");
    const [first, second] = Array.from(select.options);
    fireEvent.change(select, { target: { value: second.value } });
    expect(screen.getByDisplayValue("이지수")).toBeTruthy();
    fireEvent.click(screen.getByText("50,000원"));
    fireEvent.click(await screen.findByRole("button", { name: "15만" }));
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    fireEvent.change(screen.getByLabelText("확인할 기록"), { target: { value: first.value } });
    expect(screen.getByDisplayValue("김민수 가족")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "2개 기록 저장" }));
    await waitFor(() => expect(addRecords).toHaveBeenCalledExactlyOnceWith([
      expect.objectContaining({ mode: "paid", name: "김민수 가족", amount: 100000, type: "축의금" }),
      expect.objectContaining({ mode: "paid", name: "이지수", amount: 150000, type: "조의금" }),
    ], "csv_import"));
  });
});

vi.mock("@/apis/budgetCalculator/readPhoto", () => ({
  readPhoto: async () => "신랑 김민수\n신부 이지수\n2026년 10월 1일\n축의금 10만원",
}));

it("안내 사진 인식 결과를 확인한 뒤 이름을 수정해서 보낸 마음으로 저장한다", async () => {
  const addRecord = vi.fn().mockResolvedValue(undefined);
  useRecordStore.setState({ currentMode: "paid", addRecord });
  useRecordStore.getState().startAddingRecord();
  render(<TDSMobileAITProvider><RecordFormFlow /></TDSMobileAITProvider>);
  fireEvent.click(await screen.findByText("자동 입력"));
  const file = new File(["photo"], "청첩장.jpg", { type: "image/jpeg" });
  fireEvent.change(await screen.findByLabelText("안내 사진 파일"), { target: { files: [file] } });
  const apply = await screen.findByText("위 항목만 채우기");
  expect(useRecordStore.getState().editingRecord?.name).toBe("");
  fireEvent.click(apply);
  expect(screen.getByDisplayValue("2026-10-01")).toBeTruthy();
  expect(addRecord).not.toHaveBeenCalled();
  fireEvent.change(screen.getByDisplayValue("김민수"), { target: { value: "이지수" } });
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  await waitFor(() => expect(addRecord).toHaveBeenCalledWith(expect.objectContaining({
    mode: "paid", name: "이지수", type: "축의금", date: "2026-10-01", amount: 100000,
  })));
});

it("직접 입력을 먼저 보여주고 자동 입력에서 돌아와도 초안을 유지한다", async () => {
  useRecordStore.setState({ currentMode: "paid" });
  useRecordStore.getState().startAddingRecord();
  render(<TDSMobileAITProvider><RecordFormFlow /></TDSMobileAITProvider>);
  const name = await screen.findByPlaceholderText("누구에게?");
  expect(screen.queryByText("사진 선택")).toBeNull();
  expect(screen.queryByText("CSV 파일로 불러오기")).toBeNull();
  expect(screen.getByText("관계와 날짜").closest("button")?.getAttribute("aria-expanded")).toBe("false");
  fireEvent.change(name, { target: { value: "민수" } });
  fireEvent.click(screen.getByText("축의금"));
  fireEvent.click(screen.getByText("자동 입력"));
  expect(screen.queryByText("저장")).toBeNull();
  fireEvent.click(screen.getByLabelText("기록으로 돌아가기"));
  expect(screen.getByDisplayValue("민수")).toBeTruthy();
  expect(screen.getByText("축의금").closest("button")?.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(screen.getByText("금액 입력"));
  expect(useRecordStore.getState().currentPage).toBe("amountInput");
});

it("이름 칸에 메모를 붙이면 선택한 값만 채우고 수정한 뒤 저장한다", async () => {
  const addRecord = vi.fn().mockResolvedValue(undefined);
  useRecordStore.setState({ currentMode: "paid", addRecord });
  useRecordStore.getState().startAddingRecord("축의금");
  const store = useRecordStore.getState();
  store.setEditingRecord({ ...store.editingRecord!, amount: 50000 });
  render(<TDSMobileAITProvider><RecordFormFlow /></TDSMobileAITProvider>);
  const name = await screen.findByPlaceholderText("누구에게?");
  expect(fireEvent.paste(name, { clipboardData: { getData: () => "김민수" } })).toBe(true);
  expect(fireEvent.paste(name, { clipboardData: { getData: () => "김민수 10만원 2026.12.18" } })).toBe(false);
  expect(useRecordStore.getState().editingRecord?.name).toBe("");
  fireEvent.click(screen.getByRole("checkbox", { name: /금액/ }));
  fireEvent.click(screen.getByText("2개 항목 채우기"));
  expect(addRecord).not.toHaveBeenCalled();
  fireEvent.change(await screen.findByDisplayValue("김민수"), { target: { value: "김민수 형" } });
  fireEvent.click(screen.getByRole("button", {name: "저장"}));
  await waitFor(() => expect(addRecord).toHaveBeenCalledWith(expect.objectContaining({
    name: "김민수 형", amount: 50000, type: "축의금", date: "2026-12-18",
  })));
});

it("받은 마음에서도 자동 입력에서 메모를 검토할 수 있다", async () => {
  useRecordStore.setState({ currentMode: "received", records: [] });
  useRecordStore.getState().startAddingRecord();
  render(<TDSMobileAITProvider><RecordFormFlow /></TDSMobileAITProvider>);
  fireEvent.click(await screen.findByText("자동 입력"));
  fireEvent.click(screen.getByText("메모 붙여넣기"));
  fireEvent.change(screen.getByLabelText("기록 메모"), { target: { value: "이지수 5만원 친구 용돈" } });
  fireEvent.click(screen.getByText("4개 항목 채우기"));
  expect(useRecordStore.getState().editingRecord).toMatchObject({
    name: "이지수", amount: 50000, relation: "친구", type: "용돈", mode: "received",
  });
});
