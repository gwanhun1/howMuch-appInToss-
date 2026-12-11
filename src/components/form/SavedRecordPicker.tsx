import { useMemo, useState } from "react";
import { ListRow, Text, TextField } from "@toss/tds-mobile";
import { adaptive } from "@toss/tds-colors";
import { normalizeName } from "../../hooks/usePeopleSearch";
import type { MoneyRecord } from "../../types/record";

const RECENT_RECORD_COUNT = 5;

interface Props {
  records: MoneyRecord[];
  onSelect: (record: MoneyRecord) => void;
}

export function SavedRecordPicker({ records, onSelect }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const recentRecords = useMemo(
    () => [...records].sort((a, b) =>
      (b.createdAt || b.date || "").localeCompare(a.createdAt || a.date || ""),
    ),
    [records],
  );
  const search = normalizeName(query);
  const visibleRecords = search
    ? recentRecords.filter((record) => normalizeName(record.name).includes(search))
    : recentRecords.slice(0, RECENT_RECORD_COUNT);

  return (
    <>
      <ListRow
        contents={<ListRow.Texts type="1RowTypeA" top="저장된 내역 불러오기" />}
        arrowType={expanded ? "down" : "right"}
        aria-expanded={expanded}
        onClick={() => {
          setExpanded(!expanded);
          setQuery("");
        }}
      />
      {expanded && (
        <>
          <TextField
            variant="line"
            label="저장된 이름 검색"
            labelOption="sustain"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="이름으로 검색"
          />
          {visibleRecords.length === 0 && (
            <div role="status" style={{ padding: "12px 20px" }}>
              <Text typography="t7" color={adaptive.grey600}>
                일치하는 내역이 없어요
              </Text>
            </div>
          )}
          {visibleRecords.map((record) => (
            <ListRow
              key={record.id}
              contents={(
                <ListRow.Texts
                  type="2RowTypeA"
                  top={`${record.name} · ${record.amount.toLocaleString()}원`}
                  bottom={[
                    record.mode === "paid" ? "보낸 마음" : "받은 마음",
                    record.type,
                    record.relation,
                    record.date,
                  ].filter(Boolean).join(" · ")}
                />
              )}
              arrowType="right"
              onClick={() => {
                onSelect(record);
                setExpanded(false);
                setQuery("");
              }}
            />
          ))}
        </>
      )}
    </>
  );
}
