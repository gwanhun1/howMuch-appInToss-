import { useEffect, useRef, useState } from "react";
import { Button, Text, useToast } from "@toss/tds-mobile";
import { adaptive } from "@toss/tds-colors";
import { Notification } from "@apps-in-toss/web-framework";
import { EVENT_REMINDER_TEMPLATE } from "../../utils/eventReminder";

interface Props {
  enabled: boolean;
  canEnable: boolean;
  onChange: (enabled: boolean) => void;
}

export function EventReminderOption({ enabled, canEnable, onChange }: Props) {
  const { openToast } = useToast();
  const [pending, setPending] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);
  useEffect(() => () => {
    cleanupRef.current?.();
    cleanupRef.current = null;
  }, []);

  const enable = () => {
    if (pending || cleanupRef.current) return;
    const finish = () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
      setPending(false);
    };
    const fail = (error: unknown) => {
      finish();
      const updateMessage = error instanceof Error && "code" in error &&
        error.code === "UNSUPPORTED_APP_VERSION" ? error.message : "";
      openToast(updateMessage || "토스앱에서 알림 동의를 다시 시도해 주세요");
    };

    try {
      if (!Notification.requestAgreement.isSupported()) {
        openToast("토스 앱을 최신 버전으로 업데이트해 주세요");
        return;
      }
      setPending(true);
      let completed = false;
      const cleanup = Notification.requestAgreement({
        options: { templateCode: EVENT_REMINDER_TEMPLATE },
        onEvent: ({ type }) => {
          completed = true;
          finish();
          if (type === "newAgreement" || type === "alreadyAgreed") onChange(true);
        },
        onError: (error) => {
          completed = true;
          fail(error);
        },
      });
      if (completed) cleanup();
      else cleanupRef.current = cleanup;
    } catch (error) {
      fail(error);
    }
  };

  return (
    <div style={{ padding: "0 20px 16px", display: "flex", alignItems: "center", gap: 12 }}>
      <Text typography="t7" color={adaptive.grey700} style={{ flex: 1 }}>
        경조사 일정 전날 오전 9시 알림
      </Text>
      <Button
        size="small"
        variant="weak"
        loading={pending}
        disabled={pending || (!enabled && !canEnable)}
        onClick={enabled ? () => onChange(false) : enable}
      >
        {enabled ? "알림 해제" : "알림 받기"}
      </Button>
    </div>
  );
}
