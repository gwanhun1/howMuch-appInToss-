import { Asset } from "@toss/tds-mobile";
import type { RecordType } from "../../types/record";

type IconName = Parameters<typeof Asset.Icon>[0]["name"];

interface FormAvatarProps {
  iconName: string;
  type: RecordType | null;
  onClick: () => void;
}

export function FormAvatar({ iconName, type, onClick }: FormAvatarProps) {
  const displayIcon = iconName.startsWith("icon-") ? iconName : "icon-face-cap";

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <button
        type="button"
        aria-label="프로필 아이콘 변경"
        onClick={onClick}
        style={{
          border: 0, padding: 0, background: "transparent",
          width: 100,
          height: 100,
          borderRadius: "50%",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          position: "relative",
          cursor: "pointer",
          filter: type === "조의금" ? "grayscale(1)" : "none",
        }}
      >
        <Asset.Icon name={displayIcon as IconName} frameShape={Asset.frameShape.CleanW100} />
        <span
          style={{
            position: "absolute",
            bottom: 0,
            right: 0,
            backgroundColor: "#ffffff",
            borderRadius: "50%",
            width: "28px",
            height: "28px",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
          }}
        >
          <Asset.Icon
            name="icon-pencil-blue"
            frameShape={Asset.frameShape.CleanW16}
            style={{ width: 30, height: 30 }}
          />
        </span>
      </button>
    </div>
  );
}
