import { useEffect, useRef, useState } from "react";
import { parseInvitation } from "@/apis/budgetCalculator/invitation";
import type { PlannedExpense } from "@/apis/budgetCalculator/type";
import { FeatureTextField } from "@/components/growth/FeatureTextField";
import { Button, Spacing, Text } from "@toss/tds-mobile";
import { FeatureHeader } from "@/components/growth/FeatureHeader";
import { MAX_PLAN_ROWS, parseExpenseAmount } from "@/apis/budgetCalculator";
import type { useBudgetCalculator } from "@/hooks/useBudgetCalculator";
import type { GuideEvent } from "@/apis/amountGuide/type";
import type { RecordType } from "@/types/record";
import "../growth/growth.css";

type Model = ReturnType<typeof useBudgetCalculator>;
export function BudgetCalculator({ model, onBack, onGuide }: {
  model: Model; onBack: () => void; onGuide: (id: string, type: GuideEvent) => void;
}) {
  const incomplete = model.summary.missingIds.length + model.summary.invalidIds.length;
  return <main className="growth-page">
    <FeatureHeader title="경조사비 계산기" onBack={onBack} />
    <div className="growth-content">
      <Text typography="t3" fontWeight="bold">이번 달, 얼마 준비할까요?</Text>
      <p className="growth-note">예정된 경조사와 금액을 더해보세요. 계산 내용은 실제 지출 기록에 포함되지 않아요.</p>
      <label className="growth-field">계획할 달<input type="month" value={model.month} onChange={(e) => model.setMonth(e.target.value)} /></label>
      <FeatureTextField variant="box" label="준비한 예산 (선택)" inputMode="numeric" suffix="원"
        value={model.budget} maxLength={9} placeholder="예산과 예정 금액을 비교해보세요"
        onChange={(e) => model.setBudget(e.target.value.replace(/[^0-9]/g, ""))} />
      {model.budget && parseExpenseAmount(model.budget) === null && <p className="growth-error">예산은 1원부터 1억 원까지 입력해주세요.</p>}
      <section className="growth-card" aria-label="예정 금액 합계" aria-live="polite">
        <Text typography="t6">{model.month || "선택한 달"} · 예정 {model.rows.length}건</Text><Spacing size={8} />
        <Text typography="t2" fontWeight="bold" className="growth-total">{model.summary.total.toLocaleString()}원</Text>
        <p className="growth-note">{Object.entries(model.summary.counts).map(([type, count]) => `${type} ${count}건`).join(" · ") || "예정된 경조사를 추가해주세요."}</p>
        {incomplete > 0 && <p className="growth-error">금액 확인이 필요한 {incomplete}건은 합계에서 제외했어요.</p>}
        {model.summary.remaining !== null && <p>{model.summary.remaining >= 0
          ? `예산에서 ${model.summary.remaining.toLocaleString()}원 남아요.`
          : `예산보다 ${Math.abs(model.summary.remaining).toLocaleString()}원 더 필요해요.`}</p>}
      </section>
      {model.rows.map((row, index) => <PlanRow key={row.id} saved={row} index={index} model={model} onGuide={onGuide} />)}
      <Button display="block" variant="weak" disabled={model.rows.length >= MAX_PLAN_ROWS} onClick={model.addRow}>예정 경조사 추가하기</Button>
      <p className="growth-note">최대 {MAX_PLAN_ROWS}건까지 계산할 수 있어요. 입력 내용은 현재 이용 중에만 유지되며 앱을 닫거나 새로고침하면 사라져요.</p>
    </div>
  </main>;
}

function PlanRow({ saved, index, model, onGuide }: {
  saved: PlannedExpense;
  index: number;
  model: Model;
  onGuide: (id: string, type: GuideEvent) => void;
}) {
  const [draft, setDraft] = useState<PlannedExpense | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const task = useRef<AbortController | null>(null);
  useEffect(() => () => task.current?.abort(), []);
  const row = draft ?? saved;

  function update(patch: Partial<Omit<PlannedExpense, "id">>) {
    if (busy) {
      task.current?.abort();
      setBusy(false);
      setMessage("");
    }
    if (draft) setDraft({ ...draft, ...patch });
    else model.updateRow(saved.id, patch);
  }

  function fill(text: string) {
    const result = parseInvitation(text);
    if (!result) {
      setMessage("행사 종류를 찾지 못했어요. 다른 사진이나 안내 문구를 사용해 주세요.");
      return;
    }
    const amount = result.amount || saved.amount || (result.type === "축의금" ? "100000" : "50000");
    setDraft({ ...saved, ...result, amount });
    setMessage(result.amount ? "안내문에서 금액을 읽었어요." : saved.amount
      ? "금액을 찾지 못해 기존 금액을 유지했어요."
      : "금액을 찾지 못해 " + Number(amount) / 10000 + "만 원을 제안했어요.");
    setNotice("");
  }

  async function scan(file: File) {
    if (file.size > 15 * 1024 * 1024) {
      setMessage("15MB 이하의 사진을 선택해 주세요.");
      return;
    }
    const controller = new AbortController();
    task.current = controller;
    setBusy(true);
    setMessage("사진에서 글자를 읽고 있어요…");
    const timer = window.setTimeout(() => {
      controller.abort();
      setBusy(false);
      setMessage("사진을 읽는 데 시간이 걸려요. 안내 문구를 붙여넣어 주세요.");
    }, 30000);
    controller.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
    try {
      const { readPhoto } = await import("@/apis/budgetCalculator/readPhoto");
      const text = await readPhoto(file, controller.signal);
      if (!controller.signal.aborted) fill(text);
    } catch {
      if (!controller.signal.aborted) setMessage("사진을 읽지 못했어요. 다른 사진을 선택하거나 안내 문구를 붙여넣어 주세요.");
    } finally {
      clearTimeout(timer);
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <section className="growth-card" aria-label={`예정 경조사 ${index + 1}`}>
        <div className="growth-row-head"><Text typography="t5" fontWeight="bold">예정 경조사 {index + 1}</Text>
          <Button size="small" variant="weak" color="dark" aria-label={`예정 경조사 ${index + 1} 삭제`} onClick={() => model.removeRow(row.id)}>삭제</Button></div>
        <Spacing size={16} />
        {!draft && <>
          <input hidden ref={input} type="file" accept="image/*" onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void scan(file);
          }} />
          <Button display="block" variant="weak" disabled={busy} onClick={() => input.current?.click()}>안내 사진으로 채우기</Button>
          <p className="growth-note">사진은 이 기기에서만 읽어요.</p>
          <details>
            <summary>안내 문구로 채우기</summary>
            <label className="growth-field">안내 문구<textarea rows={3} maxLength={3000} value={notice}
              placeholder="청첩장이나 부고 문자를 붙여넣어 주세요" onChange={(e) => setNotice(e.target.value)} /></label>
            <Button size="small" disabled={busy || !notice.trim()} onClick={() => fill(notice)}>문구에서 읽기</Button>
          </details>
        </>}
        <p role="status" className="growth-note">{message} {draft && "아래 내용을 확인하고 저장하면 합계에 반영돼요."}</p>
        <FeatureTextField variant="box" label="이름·행사 (선택)" placeholder="예: 친구 결혼식" maxLength={50}
          value={row.name} onChange={(e) => update({ name: e.target.value })} />
        <label className="growth-field">종류<select value={row.type} onChange={(e) => update({ type: e.target.value as RecordType })}>
          {["축의금", "조의금", "돌잔치", "용돈"].map((type) => <option key={type}>{type}</option>)}</select></label>
        <FeatureTextField variant="box" label="예정 금액" inputMode="numeric" suffix="원" placeholder="예정 금액을 입력해주세요"
          value={row.amount} maxLength={9} onChange={(e) => update({ amount: e.target.value.replace(/[^0-9]/g, "") })} />
        {row.amount && parseExpenseAmount(row.amount) === null && <p className="growth-error">1원부터 1억 원까지 입력해주세요.</p>}
        <Spacing size={12} />
        <div className="growth-actions">{[50000, 100000, 150000].map((amount) => <Button key={amount} size="small" variant="weak"
          color={row.amount === String(amount) ? "primary" : "dark"} aria-pressed={row.amount === String(amount)}
          onClick={() => update({ amount: String(amount) })}>{amount / 10000}만 원</Button>)}
          {!draft && row.type !== "용돈" && <Button size="small" variant="weak" onClick={() => onGuide(row.id, row.type as GuideEvent)}>금액 가이드 보기</Button>}</div>

      {draft && <div className="growth-actions" style={{ marginTop: 16 }}>
        <Button variant="weak" color="dark" onClick={() => { setDraft(null); setMessage(""); }}>취소</Button>
        <Button disabled={!parseExpenseAmount(row.amount)} onClick={() => {
          model.updateRow(saved.id, draft);
          setDraft(null);
          setMessage("계산기에 저장했어요. 앱을 닫으면 사라져요.");
        }}>계산기에 저장</Button>
      </div>}
    </section>;
}
