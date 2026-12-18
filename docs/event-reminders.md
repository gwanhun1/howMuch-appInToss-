# 경조사 일정 푸시 알림

앱인토스 캠페인 `howmuch-ledger-event-reminder`는 사용자가 알림을 신청한 경조사 일정의 하루 전에 발송합니다. 토스 앱에서 미래 날짜가 있는 축의금·조의금·돌잔치 기록을 열고 **관계와 날짜 → 알림 받기**를 선택하면 토스 알림 동의 화면이 열립니다. 동의한 뒤 기록을 저장하면 알림이 신청됩니다. 날짜를 바꾸면 새 일정에서 다시 신청할 수 있고, **알림 해제**를 선택하고 저장하거나 기록을 삭제하면 예약이 취소됩니다.

발송 작업은 매일 한국 시간 오전 9시에 예약하며 실제 실행은 지연될 수 있습니다. 같은 날에 예정된 기록이 여러 건이면 사용자당 한 번 발송합니다. 토스에는 발급받은 사용자 식별키와 템플릿 코드만 전달합니다. 결과가 불명확한 요청은 중복 발송을 막기 위해 자동 재시도하지 않습니다.

## 무료 운영 조건

기본 상태에서는 예약 작업을 건너뛰고 앱 알림 옵션도 끕니다. 운영 DB는 미리보기에도 읽기 사용량이 발생합니다. 토스 기능성 발송료가 0원이고 DB와 실행 환경에서 한도 초과 시 자동 결제가 없음을 확인한 경우에만 서버에 `EVENT_REMINDERS_FREE_CONFIRMED=true`를 설정합니다. 이 값은 수동 확인 표시이며 요금 변경을 감지하지 않습니다. 조건이 달라지면 예약을 중단하고 설정을 제거합니다.

운영 연결 없이 차단 동작을 검사하려면 Node 24에서 `node --test scripts/check-event-reminders.mjs scripts/check-reminder-dispatch.mjs`를 실행합니다.

## GitHub Actions 운영 연동

공개 저장소 main의 `.github/workflows/event-reminders.yml`만 사용합니다. 별도 서버 예약과 병행하지 않습니다.

1. 무료 조건과 Firestore 사용자별 접근 권한을 확인하고 `records.eventReminderDate` 컬렉션 그룹 인덱스를 준비합니다.
2. Actions 변수에 `GOOGLE_CLOUD_PROJECT`와 `EVENT_REMINDERS_FREE_CONFIRMED=true`를 설정하고 전용 서비스 계정 JSON을 Actions 비밀값 `REMINDER_GOOGLE_CREDENTIALS_JSON`에 등록합니다. 앱 번들에는 포함하지 않습니다.
3. 수동 실행은 미리보기 전용입니다. 운영 DB를 조회하지만 발송하거나 이력을 쓰지 않습니다. 동의한 테스트 계정으로 대상 건수를 확인합니다.
4. 토스 서버용 인증서와 개인키 PEM을 각각 비밀값 `TOSS_MTLS_CERT`, `TOSS_MTLS_KEY`로 등록하고 예약 발송 변수 `EVENT_REMINDERS_SEND_ENABLED=true`를 설정합니다. 이후 앱에 `VITE_EVENT_REMINDERS_ENABLED=true`를 적용합니다.
5. 중단하려면 무료 확인 변수를 삭제하고 진행 중인 실행을 취소합니다. 공개 저장소의 예약 작업은 장기 비활동으로 중지될 수 있으므로 실행 이력을 확인합니다.
