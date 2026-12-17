import { useRef, useState } from "react";
import { Button, ListRow, Text } from "@toss/tds-mobile";
import { adaptive } from "@toss/tds-colors";
import { EXAMPLE_RECORD_CSV, MAX_CSV_BYTES, MAX_RECORD_CSV_ROWS, parseRecordCsv } from "@/apis/recordCsv";
import type { RecordCsvDraft } from "@/apis/recordCsv";

interface Props {
  disabled: boolean;
  onImport: (drafts: RecordCsvDraft[]) => void;
}

export function RecordCsvPicker({ disabled, onImport }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const importText = (text: string) => {
    try {
      onImport(parseRecordCsv(text));
      setError("");
      setExpanded(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "CSV 내용을 읽지 못했어요.");
    }
  };

  const readFile = async (file: File) => {
    if (file.size > MAX_CSV_BYTES) {
      setError("CSV 파일은 100KB 이하로 선택해주세요.");
      return;
    }
    setError("");
    setIsReading(true);
    try {
      const bytes = await file.arrayBuffer();
      if (!fileInput.current) return;
      importText(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    } catch {
      setError("파일을 읽지 못했어요. 엑셀에서 CSV UTF-8 형식으로 저장한 뒤 다시 선택해주세요.");
    } finally {
      setIsReading(false);
    }
  };

  return (
    <>
      <ListRow
        contents={<ListRow.Texts type="1RowTypeA" top="CSV 파일로 불러오기" />}
        arrowType={expanded ? "down" : "right"}
        aria-expanded={expanded}
        onClick={() => {
          if (!disabled) setExpanded(!expanded);
        }}
      />
      {expanded && (
        <div style={{ display: "grid", gap: 8, padding: "4px 20px 16px" }}>
          <Text typography="t7" color={adaptive.grey700}>
            엑셀에서 CSV UTF-8로 저장한 파일을 선택해 주세요. 최대 {MAX_RECORD_CSV_ROWS}개의 기록을 불러와 확인하고 수정할 수 있어요.
          </Text>
          <Text typography="t7" color={adaptive.grey700}>
            첫 줄에 이름,금액을 넣어주세요. 카테고리, 관계, 날짜도 불러올 수 있어요.
          </Text>
          <input
            ref={fileInput}
            aria-label="CSV 기록 파일"
            type="file"
            accept=".csv,text/csv"
            hidden
            disabled={disabled || isReading}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void readFile(file);
            }}
          />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <Button size="small" variant="weak" loading={isReading} disabled={disabled || isReading}
              onClick={() => fileInput.current?.click()}>
              CSV 파일 선택
            </Button>
            <Button size="small" variant="weak" disabled={disabled || isReading}
              onClick={() => importText(EXAMPLE_RECORD_CSV)}>
              예시로 채우기
            </Button>
          </div>
          {error && <div role="alert"><Text typography="t7" color={adaptive.red500}>{error}</Text></div>}
        </div>
      )}
    </>
  );
}
