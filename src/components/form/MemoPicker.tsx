import { useState } from "react";
import { Button } from "@toss/tds-mobile";
import { parseRecordMemo, type MemoFields } from "@/apis/recordMemo";
import styles from "./RecordForm.module.css";

const labels = { name: "이름", amount: "금액", type: "상황", relation: "관계", date: "날짜" };
const keys = Object.keys(labels) as (keyof MemoFields)[];

export function MemoPicker({ initial, onApply }: { initial: string; onApply: (fields: MemoFields) => void }) {
  const [text, setText] = useState(initial);
  const [excluded, setExcluded] = useState<string[]>([]);
  const fields = parseRecordMemo(text);
  const found = keys.filter(key => fields[key] != null);
  const selected = found.filter(key => !excluded.includes(key));

  return (
    <div className={styles.memo}>
      <label>
        <span hidden={found.length > 0}>한 사람의 메모나 안내 문구를 넣어 주세요</span>
        <textarea aria-label="기록 메모" rows={3} maxLength={3000} className={styles.notice}
          placeholder={"예) 김민수 결혼식 10만원\n2026.12.18 친구"}
          value={text}
          onChange={event => {
            setText(event.target.value);
            setExcluded([]);
            if ((event.nativeEvent as InputEvent).inputType === "insertFromPaste") event.target.blur();
          }} />
      </label>
      <p className={styles.privacy} role="status">
        {!text.trim() ? "메모는 이 기기에서만 분석해요." : found.length
          ? "선택한 항목만 채워요. 수정 후 저장하세요."
          : "읽을 항목을 찾지 못했어요. 이름, 금액이나 연도가 있는 날짜를 넣어 주세요."}
      </p>
      {found.length > 0 && <>
        <div className={styles.results}>
          {found.map(key => (
            <label key={key}>
              <input type="checkbox" checked={selected.includes(key)}
                onChange={event => setExcluded(event.target.checked
                  ? excluded.filter(item => item !== key) : [...excluded, key])} />
              {labels[key]}
              <strong>{key === "amount" ? fields.amount?.toLocaleString("ko-KR") + "원" : fields[key]}</strong>
            </label>
          ))}
        </div>
        <Button display="block" disabled={!selected.length}
          onClick={() => onApply(Object.fromEntries(selected.map(key => [key, fields[key]])))}>
          {selected.length}개 항목 채우기
        </Button>
      </>}
    </div>
  );
}
