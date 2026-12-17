import styles from "./RecordForm.module.css";
import type { RecordType } from "../../types/record";
import { RECORD_TYPES } from "../../constants/category";

interface FormTypeSelectorProps {
  value: RecordType | null;
  onChange: (type: RecordType) => void;
}

export function FormTypeSelector({ value, onChange }: FormTypeSelectorProps) {
  return (
    <div className={styles.types} role="group" aria-label="어떤 상황인가요?">
      {RECORD_TYPES.map(type => (
        <button key={type} type="button" aria-pressed={value === type} onClick={() => onChange(type)}>
          {type}
        </button>
      ))}
    </div>
  );
}
