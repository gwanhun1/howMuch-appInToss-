import { useEffect, useRef, useState } from "react";
import { Button } from "@toss/tds-mobile";
import { parsePaidInvitation } from "@/apis/budgetCalculator/invitation";

type Fields = NonNullable<ReturnType<typeof parsePaidInvitation>>;

export function InvitationPicker({ onApply }: { onApply: (fields: Fields) => void }) {
  const task = useRef<AbortController | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const album = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [fields, setFields] = useState<Fields | null>(null);
  useEffect(() => () => task.current?.abort(), []);

  function parse(text: string) {
    const result = parsePaidInvitation(text);
    setFields(result);
    setMessage(result ? "" : "행사를 찾지 못했어요. 다른 사진이나 안내 문구를 사용해 주세요.");
  }

  async function scan(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setFields(null);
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
      setMessage("시간이 오래 걸려요. 안내 문구를 붙여넣어 주세요.");
    }, 30000);
    controller.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
    try {
      const { readPhoto } = await import("@/apis/budgetCalculator/readPhoto");
      controller.signal.throwIfAborted();
      const text = await readPhoto(file, controller.signal);
      if (!controller.signal.aborted) parse(text);
    } catch {
      if (!controller.signal.aborted) setMessage("사진을 읽지 못했어요. 안내 문구를 붙여넣어 주세요.");
    } finally {
      clearTimeout(timer);
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <div style={{ padding: "8px 20px", fontSize: 14 }}>
      <input hidden type="file" accept="image/*" capture="environment" ref={camera} onChange={e => void scan(e.target)} />
      <input hidden type="file" accept="image/*" aria-label="안내 사진 파일" ref={album} onChange={e => void scan(e.target)} />
      <div style={{ display: "flex", gap: 8 }}>
        <Button display="block" variant="weak" disabled={busy} onClick={() => camera.current?.click()}>안내 사진 촬영</Button>
        <Button display="block" variant="weak" disabled={busy} onClick={() => album.current?.click()}>사진 선택</Button>
      </div>
      <p>사진은 이 기기에서만 읽어요.</p>
      <details>
        <summary>안내 문구 붙여넣기</summary>
        <textarea aria-label="안내 문구" disabled={busy} rows={3} maxLength={3000}
          style={{ width: "100%", boxSizing: "border-box" }}
          onChange={e => parse(e.target.value)} />
      </details>
      <div role="status">
        {message}
        {fields && <>
          <p>{[fields.name, fields.type, fields.date, fields.relation,
            fields.amount && fields.amount.toLocaleString("ko-KR") + "원"].filter(Boolean).join(" · ")}</p>
          {!fields.date && <p>날짜를 확인할 수 없어요. 추가 정보에서 확인해 주세요.</p>}
          <Button display="block" onClick={() => {
            onApply(fields);
            setFields(null);
            setMessage("읽은 항목만 채웠어요. 내용을 확인하고 저장해 주세요.");
          }}>위 항목만 채우기</Button>
        </>}
      </div>
    </div>
  );
}
