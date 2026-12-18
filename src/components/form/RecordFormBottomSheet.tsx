import { MemoPicker } from "./MemoPicker";
import { parseRecordMemo, type MemoFields } from "@/apis/recordMemo";
import { useSheetKeyboard } from "./useSheetKeyboard";
import { ChevronDown, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import styles from "./RecordForm.module.css";
import { InvitationPicker } from "./InvitationPicker";
import { useState, useEffect, useRef } from "react";
import {
  Asset,
  BottomSheet,
  List,
  Text,
  Button,
  useToast,
} from "@toss/tds-mobile";
import { adaptive } from "@toss/tds-colors";
import { useRecordStore } from "../../stores/useRecordStore";
import type { MoneyRecord } from "../../types/record";
import { MODE_LABELS } from "../../constants/category";
import { ProfileImageBottomSheet } from "../../features/friend/components/form/ProfileImageBottomSheet";
import { FormAvatar } from "./FormAvatar";
import { FormTypeSelector } from "./FormTypeSelector";
import { FormAdditionalInfo } from "./FormAdditionalInfo";
import { SavedRecordPicker } from "./SavedRecordPicker";
import { RecordCsvPicker } from "./RecordCsvPicker";
import type { RecordCsvDraft } from "@/apis/recordCsv";
import { EventReminderOption } from "./EventReminderOption";
import { canScheduleEventReminder, isEventReminderType } from "../../utils/eventReminder";

type IconName = Parameters<typeof Asset.Icon>[0]["name"];

interface Props {
  open: boolean;
  record: MoneyRecord | null;
  onClose: () => void;
  onOpenAmountInput: () => void;
  onHome: () => void;
}

export function RecordFormBottomSheet({
  open,
  record,
  onClose,
  onOpenAmountInput,
  onHome,
}: Props) {

  const updateRecord = useRecordStore((s) => s.updateRecord);
  const removeRecord = useRecordStore((s) => s.removeRecord);
  const setSelectedRecordId = useRecordStore((s) => s.setSelectedRecordId);
  const editingRecord = useRecordStore((s) => s.editingRecord);
  const setEditingRecord = useRecordStore((s) => s.setEditingRecord);
  const addRecord = useRecordStore((s) => s.addRecord);
  const addRecords = useRecordStore((s) => s.addRecords);
  const selectedRecordId = useRecordStore((s) => s.selectedRecordId);
  const setCelebrating = useRecordStore((s) => s.setCelebrating);
  const currentMode = useRecordStore((s) => s.currentMode);
  const records = useRecordStore((s) => s.records);

  const labels = MODE_LABELS[currentMode];
  const { openToast } = useToast();

  const [importing, setImporting] = useState<boolean | { memo: string }>(false);
  const memo = typeof importing === "object" ? importing.memo : null;
  const backToForm = () => setImporting(memo === "");
  const [expanded, setExpanded] = useState(false);
  const [showValidationError, setShowValidationError] = useState(false);
  const [isProfilePickerOpen, setIsProfilePickerOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [csvDrafts, setCsvDrafts] = useState<MoneyRecord[]>([]);

  // 검증 실패 시 첫 번째 오류 필드로 스크롤/포커스하기 위한 ref
  const nameFieldRef = useRef<HTMLDivElement>(null);
  const typeFieldRef = useRef<HTMLDivElement>(null);
  const amountFieldRef = useRef<HTMLDivElement>(null);
  const formScrollRef = useRef<HTMLDivElement>(null);
  useSheetKeyboard(open, styles.sheet);
  // The same TDS scroll container is reused when switching between import and review.
  useEffect(() => {
    if (!open) return;
    const container = formScrollRef.current?.closest(".bottom-sheet--container");
    if (container) container.scrollTop = 0;
  }, [importing, open]);
  const accordionScrollTimerRef = useRef<number | null>(null);

  const isCreateMode = selectedRecordId === "new";

  useEffect(() => {
    if (!isCreateMode) setCsvDrafts([]);
  }, [isCreateMode]);

  useEffect(() => {
    if (!confirmingDelete) return;
    const t = setTimeout(() => setConfirmingDelete(false), 3000);
    return () => clearTimeout(t);
  }, [confirmingDelete]);

  useEffect(() => {
    if (open && record && !editingRecord) {
      setEditingRecord({ ...record });
    }
  }, [open, record, editingRecord, setEditingRecord]);

  useEffect(() => {
    if (open) {
      const draft = useRecordStore.getState().editingRecord;
      setExpanded(Boolean(draft?.relation || draft?.date || draft?.eventReminderDate || record?.relation || record?.date));
    }
    if (!open) {
      setImporting(false);
      setIsSubmitting(false);
      setExpanded(false);
      setShowValidationError(false);
    }
  }, [open, record?.relation, record?.date, selectedRecordId]);

  useEffect(
    () => () => {
      if (accordionScrollTimerRef.current !== null) {
        window.clearTimeout(accordionScrollTimerRef.current);
      }
    },
    [],
  );

  const handleToggleAdditionalInfo = () => {
    const willExpand = !expanded;
    setExpanded(willExpand);
    if (!willExpand) return;

    if (accordionScrollTimerRef.current !== null) {
      window.clearTimeout(accordionScrollTimerRef.current);
    }
    accordionScrollTimerRef.current = window.setTimeout(() => {
      formScrollRef.current?.lastElementChild?.scrollIntoView({
        block: "end",
        behavior: "smooth",
      });
      accordionScrollTimerRef.current = null;
    }, 320);
  };

  const handleClose = () => {
    setExpanded(false);
    setShowValidationError(false);
    setIsSubmitting(false);
    setEditingRecord(null);
    setConfirmingDelete(false);
    onClose();
  };

  const currentRecord = editingRecord || record;
  if (!currentRecord) return null;

  const importedRecords = csvDrafts.map((draft) => draft.id === currentRecord.id ? currentRecord : draft);
  const handleCsvImport = (rows: RecordCsvDraft[]) => {
    const state = useRecordStore.getState();
    const draft = state.editingRecord;
    if (!state.isRecordFormOpen || state.selectedRecordId !== "new" || draft?.id !== currentRecord.id) return;

    const [first, ...rest] = rows;
    const firstDraft = { ...draft, ...first };
    if (draft.eventReminderDate && (firstDraft.date !== draft.date || !isEventReminderType(firstDraft.type))) {
      firstDraft.eventReminderDate = null;
    }
    const imported = [firstDraft, ...rest.map((row): MoneyRecord => ({
      id: crypto.randomUUID(),
      mode: draft.mode,
      profileIcon: "icon-face-cap",
      type: draft.type,
      relation: "",
      date: "",
      ...row,
    }))];
    setImporting(false);
    setCsvDrafts(imported);
    setEditingRecord(firstDraft);
    setShowValidationError(false);
    setExpanded(true);
    openToast(`${imported.length}개 기록을 채웠어요. 내용을 확인해 주세요`);
  };

  const selectCsvDraft = (id: string) => {
    const next = importedRecords.find((draft) => draft.id === id);
    if (!next) return;
    setCsvDrafts(importedRecords);
    setEditingRecord(next);
    setShowValidationError(false);
    setExpanded(true);
  };

  const isNameInvalid = showValidationError && currentRecord.name.trim() === "";
  const isTypeInvalid = showValidationError && currentRecord.type == null;
  const isAmountInvalid = showValidationError && currentRecord.amount <= 0;
  const canEnableReminder = import.meta.env.VITE_EVENT_REMINDERS_ENABLED === "true" &&
    "ReactNativeWebView" in window &&
    isEventReminderType(currentRecord.type) &&
    canScheduleEventReminder(currentRecord.date);
  const hasReminder = Boolean(currentRecord.eventReminderDate);

  const applyFields = (fields: MemoFields) => {
    const next = { ...currentRecord, ...fields };
    if (hasReminder && (next.date !== currentRecord.date || !isEventReminderType(next.type))) {
      next.eventReminderDate = null;
    }
    setImporting(false);
    setEditingRecord(next);
    setExpanded(Boolean(next.date || next.relation));
    setShowValidationError(false);
  };

  const handlePrefill = (savedRecord: MoneyRecord) => {
    setImporting(false);
    setExpanded(true);
    const type = savedRecord.type ?? currentRecord.type;
    setEditingRecord({
      ...currentRecord,
      name: savedRecord.name,
      type,
      amount: savedRecord.amount,
      relation: savedRecord.relation,
      profileIcon: savedRecord.profileIcon,
      ...(hasReminder && !isEventReminderType(type) ? { eventReminderDate: null } : {}),
    });
    setShowValidationError(false);
    openToast("저장된 내역을 채웠어요. 내용을 확인해 주세요");
  };

  const handleSave = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    const isValid =
      currentRecord.name.trim() !== "" &&
      currentRecord.type != null &&
      currentRecord.amount > 0;
    if (!isValid) {
      setShowValidationError(true);
      setIsSubmitting(false);

      // 첫 번째 오류 필드로 부드럽게 스크롤 + 이름 필드면 포커스
      requestAnimationFrame(() => {
        let target: HTMLDivElement | null = null;
        let focusInput = false;
        if (currentRecord.name.trim() === "") {
          target = nameFieldRef.current;
          focusInput = true;
        } else if (currentRecord.amount <= 0) {
          target = amountFieldRef.current;
        } else if (currentRecord.type == null) {
          target = typeFieldRef.current;
        }
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "nearest" });
          if (focusInput) {
            const input = target.querySelector("input");
            input?.focus({ preventScroll: true });
          }
        }
      });
      return;
    }

    const missing = importedRecords.findIndex((draft) => !draft.name.trim() || draft.type == null || draft.amount <= 0);
    if (missing !== -1) {
      selectCsvDraft(importedRecords[missing].id);
      setShowValidationError(true);
      setIsSubmitting(false);
      openToast(`${missing + 1}번째 기록을 확인해주세요`);
      return;
    }

    const recordToSave = { ...currentRecord, name: currentRecord.name.trim() };
    const reminderExpired = recordToSave.eventReminderDate &&
      recordToSave.eventReminderDate !== record?.eventReminderDate &&
      !canScheduleEventReminder(recordToSave.date);
    if (reminderExpired) {
      recordToSave.eventReminderDate = null;
    }
    const wasFirst = isCreateMode && records.length === 0;

    try {
      if (isCreateMode && importedRecords.length > 1) {
        const recordsToSave = importedRecords.map((draft) => draft.id === recordToSave.id
          ? recordToSave
          : {
            ...draft,
            name: draft.name.trim(),
            ...(draft.eventReminderDate && !canScheduleEventReminder(draft.date) ? { eventReminderDate: null } : {}),
          });
        await addRecords(recordsToSave, "csv_import");
        openToast(`${recordsToSave.length}개 기록을 저장했어요`);
        setCelebrating(true);
      } else if (isCreateMode) {
        await addRecord(recordToSave);
        openToast(
          reminderExpired
            ? "신청 시간이 지나 기록만 저장했어요"
            : wasFirst
            ? `${recordToSave.name}님을 기억해둘게요 ✨`
            : labels.addToast,
        );
        setCelebrating(true);
      } else if (record) {
        await updateRecord(record.id, recordToSave);
        openToast(reminderExpired ? "신청 시간이 지나 기록만 저장했어요" : labels.editToast);
      }
      handleClose();
    } catch (error) {
      console.error("저장 실패:", error);
      openToast("저장에 실패했어요. 잠시 후 다시 시도해주세요");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (isCreateMode) {
      handleClose();
      return;
    }
    if (!record) return;

    if (!confirmingDelete) {
      setConfirmingDelete(true);
      openToast("한 번 더 탭하면 삭제돼요");
      return;
    }

    try {
      await removeRecord(record.id);
      setSelectedRecordId(null);
      openToast(labels.deleteToast);
      handleClose();
    } catch (error) {
      console.error("삭제 실패:", error);
      openToast("삭제에 실패했어요. 잠시 후 다시 시도해주세요");
      setConfirmingDelete(false);
    }
  };

  return (
    <>
      <BottomSheet
        open={open}
        onClose={importing ? backToForm : handleClose}
        maxHeight="90vh"
        className={styles.sheet}
        cta={importing ? undefined : isCreateMode ? (
          <BottomSheet.CTA onClick={handleSave} loading={isSubmitting} disabled={isSubmitting}>
            {importedRecords.length > 1 ? `${importedRecords.length}개 기록 저장` : "저장"}
          </BottomSheet.CTA>
        ) : (
          <BottomSheet.DoubleCTA
            leftButton={(
              <Button variant="weak" onClick={handleDelete}>
                {confirmingDelete ? "정말 삭제하기" : "삭제"}
              </Button>
            )}
            rightButton={
              <Button onClick={handleSave} loading={isSubmitting} disabled={isSubmitting}>
                저장
              </Button>
            }
          />
        )}
        header={
          <div
            style={{
              padding: "16px 20px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            {importing && (
              <button className={styles.back} aria-label={memo === "" ? "자동 입력으로 돌아가기" : "기록으로 돌아가기"} onClick={backToForm}>
                <ChevronLeft aria-hidden size={24} />
              </button>
            )}
            <Text typography="t4" fontWeight="bold" style={{ minWidth: 0, flex: 1, overflowWrap: "anywhere", paddingRight: 12 }}>
              {memo !== null ? "메모 붙여넣기" : importing ? "자동 입력" : isCreateMode
                ? `${currentMode === "paid" ? "보낸 마음" : "받은 마음"} 추가`
                : `${record?.name || "기록"} 정보 수정`}
            </Text>
            {isCreateMode && !importing && csvDrafts.length <= 1 && (
              <button className={styles.fill} disabled={isSubmitting} onClick={() => setImporting(true)}>
                <Sparkles size={16} aria-hidden />자동 입력
              </button>
            )}
            {!importing && <button
              type="button"
              aria-label={
                currentRecord.isFavorite ? "중요 표시 해제" : "중요 표시"
              }
              onClick={async () => {
                const newStatus = !currentRecord.isFavorite;
                setEditingRecord({ ...currentRecord, isFavorite: newStatus });
                if (!isCreateMode && record) {
                  try {
                    await updateRecord(record.id, { isFavorite: newStatus });
                  } catch {
                    setEditingRecord(currentRecord);
                    openToast("중요 표시 변경에 실패했어요");
                  }
                }
              }}
              style={{
                cursor: "pointer",
                minWidth: 44,
                flexShrink: 0,
                minHeight: 44,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "-10px",
                padding: 0,
                border: 0,
                background: "transparent",
              }}
            >
              <Asset.Icon
                name="icon-star-blue"
                size={24}
                color={currentRecord.isFavorite ? undefined : adaptive.grey300}
              />
            </button>}
          </div>
        }
      >
        {memo !== null ? (
          <div ref={formScrollRef} className={styles.imports}>
            <MemoPicker initial={memo} onApply={applyFields} />
          </div>
        ) : importing ? (
          <div ref={formScrollRef} className={styles.imports}>
            {open && isCreateMode && !isSubmitting && csvDrafts.length === 0 && (
              <InvitationPicker key={currentRecord.id} photos={currentRecord.mode === "paid"}
                onMemo={() => setImporting({ memo: "" })} onApply={applyFields} />
            )}
            {open && isCreateMode && currentRecord.mode === "received" && records.length > 0 && csvDrafts.length === 0 && (
              <List>
                <SavedRecordPicker records={records} onSelect={handlePrefill} />
              </List>
            )}
            {open && isCreateMode && csvDrafts.length <= 1 && (
              <List>
                <RecordCsvPicker disabled={isSubmitting} onImport={handleCsvImport} />
              </List>
            )}
          </div>
        ) : (
          <div ref={formScrollRef} className={styles.form}>
            {open && importedRecords.length > 0 && (
              <div style={{ padding: "8px 20px 12px" }}>
                <Text typography="t7" color={adaptive.grey700} role="status">
                  {importedRecords.length}개 기록을 불러왔어요. 내용을 확인하고 수정한 뒤 저장해주세요.
                </Text>
                {importedRecords.length > 1 && (
                  <label style={{ display: "grid", gap: 4, marginTop: 8, fontSize: 14 }}>
                    확인할 기록
                    <select value={currentRecord.id} disabled={isSubmitting}
                      onChange={(event) => selectCsvDraft(event.target.value)}
                      style={{ width: "100%", minHeight: 44, padding: "8px 12px", border: `1px solid ${adaptive.grey300}`, borderRadius: 8, fontSize: 16 }}>
                      {importedRecords.map((draft, index) => (
                        <option key={draft.id} value={draft.id}>
                          {index + 1}. {draft.name || "이름 없음"} · {draft.amount.toLocaleString()}원
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}
            <FormAvatar
              iconName={currentRecord.profileIcon}
              type={currentRecord.type}
              onClick={() => setIsProfilePickerOpen(true)}
            />
            <div ref={nameFieldRef} className={styles.person}>
              <input
                aria-label="이름"
                enterKeyHint="done"
                onPaste={event => {
                  if (!isCreateMode || csvDrafts.length || isSubmitting) return;
                  const text = event.clipboardData.getData("text/plain").trim();
                  const fields = parseRecordMemo(text);
                  if (!fields.amount && !fields.date) return;
                  event.preventDefault();
                  event.currentTarget.blur();
                  setImporting({ memo: text });
                }}
                onKeyDown={event => {
                  if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur();
                }}
                aria-invalid={isNameInvalid}
                className={styles.name}
                value={currentRecord.name}
                onChange={e => setEditingRecord({ ...currentRecord, name: e.target.value.slice(0, 20) })}
                placeholder={currentRecord.mode === "paid" ? "누구에게?" : "누구에게서?"}
                maxLength={20}
              />
              {isNameInvalid && <span role="alert">이름을 입력해주세요</span>}
            </div>
            <div ref={amountFieldRef} className={styles.money}>
              <button onClick={onOpenAmountInput} aria-invalid={isAmountInvalid}>
                {currentRecord.amount > 0 ? currentRecord.amount.toLocaleString("ko-KR") + "원" : "금액 입력"}
                <ChevronRight size={22} strokeWidth={2.5} aria-hidden />
              </button>
              {isAmountInvalid && <span role="alert">금액을 입력해주세요</span>}
            </div>
            <List>
              <div ref={typeFieldRef}>
                <FormTypeSelector
                  value={currentRecord.type}
                  onChange={(type) => {
                    if (showValidationError) setShowValidationError(false);
                    setEditingRecord({
                      ...currentRecord,
                      type,
                      ...(!isEventReminderType(type) && hasReminder ? { eventReminderDate: null } : {}),
                    });
                  }}
                />
                {isTypeInvalid && (
                  <div style={{ padding: "6px 20px 0" }}>
                    <Text typography="t7" color={adaptive.red500}>
                      어떤 상황인지 선택해주세요
                    </Text>
                  </div>
                )}
              </div>
              <button className={styles.details} aria-expanded={expanded} onClick={handleToggleAdditionalInfo}>
                관계와 날짜
                <span>{[currentRecord.relation, currentRecord.date].filter(Boolean).join(" · ") || "선택"}</span>
                <ChevronDown size={18} aria-hidden />
              </button>
              {expanded && <div onTouchMove={e => e.stopPropagation()}>
                <FormAdditionalInfo
                  expanded={expanded}
                  allowCustomRelation={csvDrafts.length > 0}
                  relation={currentRecord.relation}
                  date={currentRecord.date}
                  onRelationChange={(rel) =>
                    setEditingRecord({ ...currentRecord, relation: rel })
                  }
                  onDateChange={(date) => setEditingRecord({
                    ...currentRecord,
                    date,
                    ...(date !== currentRecord.date && hasReminder ? { eventReminderDate: null } : {}),
                  })}
                />
                {open && (canEnableReminder || hasReminder) && (
                  <EventReminderOption
                    key={`${currentRecord.id}:${currentRecord.date}`}
                    enabled={hasReminder}
                    canEnable={canEnableReminder}
                    onChange={(enabled) => {
                      const draft = useRecordStore.getState().editingRecord;
                      if (!draft || draft.id !== currentRecord.id || draft.date !== currentRecord.date) return;
                      if (enabled && (!isEventReminderType(draft.type) || !canScheduleEventReminder(draft.date))) return;
                      setEditingRecord({ ...draft, eventReminderDate: enabled ? draft.date : null });
                    }}
                  />
                )}
              </div>}
            </List>
          </div>
        )}
      </BottomSheet>
      <ProfileImageBottomSheet
        open={isProfilePickerOpen}
        onClose={() => setIsProfilePickerOpen(false)}
        onHome={() => {
          setIsProfilePickerOpen(false);
          onHome();
        }}
        currentIcon={
          (currentRecord?.profileIcon?.startsWith("icon-")
            ? currentRecord.profileIcon
            : "icon-face-cap") as IconName
        }
        onSelect={(icon: string) => {
          if (currentRecord)
            setEditingRecord({ ...currentRecord, profileIcon: icon });
          setIsProfilePickerOpen(false);
        }}
      />
    </>
  );
}
