import { Camera, Image, ClipboardPaste } from "lucide-react";
import styles from "./RecordForm.module.css";
import { useEffect, useRef, useState } from "react";
import { Button } from "@toss/tds-mobile";
import { parsePaidInvitation } from "@/apis/budgetCalculator/invitation";

type Fields = NonNullable<ReturnType<typeof parsePaidInvitation>>;

export function InvitationPicker({ onApply, onMemo, photos }: { onApply: (fields: Fields) => void; onMemo: () => void; photos: boolean }) {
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

  const memo = (
    <button disabled={busy} onClick={onMemo}>
      <ClipboardPaste aria-hidden />메모 붙여넣기
    </button>
  );
  if (!photos) return <div className={styles.memoOnly}>{memo}</div>;

  return (
    <div style={{ padding: "8px 20px", fontSize: 14 }}>
      <input hidden type="file" accept="image/*" capture="environment" ref={camera} onChange={e => void scan(e.target)} />
      <input hidden type="file" accept="image/*" aria-label="안내 사진 파일" ref={album} onChange={e => void scan(e.target)} />
      <div className={styles.sources}>
        <button disabled={busy} onClick={() => camera.current?.click()}>
          <Camera aria-hidden />사진 촬영
        </button>
        <button disabled={busy} onClick={() => album.current?.click()}>
          <Image aria-hidden />사진 선택
        </button>
        {memo}
      </div>
      <p className={styles.privacy}>사진과 메모는 이 기기에서만 읽어요.</p>
      <div role="status">
        {message}
        {fields && <>
          <p>{[fields.name, fields.type, fields.date, fields.relation,
            fields.amount && fields.amount.toLocaleString("ko-KR") + "원"].filter(Boolean).join(" · ")}</p>
          {!fields.date && <p>날짜를 확인할 수 없어요. 추가 정보에서 확인해 주세요.</p>}
          <Button display="block" onClick={() => onApply(fields)}>위 항목만 채우기</Button>
        </>}
      </div>
    </div>
  );
}
