# 경조사 일정 푸시 알림

앱인토스 캠페인 `howmuch-ledger-event-reminder`는 사용자가 알림을 신청한 경조사 일정의 하루 전에 발송합니다. 토스 앱에서 미래 날짜가 있는 축의금·조의금·돌잔치 기록을 열고 **관계와 날짜 → 알림 받기**를 선택하면 토스 알림 동의 화면이 열립니다. 동의한 뒤 기록을 저장하면 알림이 신청됩니다. 날짜를 바꾸면 새 일정에서 다시 신청할 수 있고, **알림 해제**를 선택하고 저장하거나 기록을 삭제하면 예약이 취소됩니다.

발송 작업은 매일 한국 시간 오전 9시에 실행합니다. 같은 날에 예정된 기록이 여러 건이면 사용자당 한 번 발송합니다. 토스에는 발급받은 사용자 식별키와 템플릿 코드만 전달합니다. 결과가 불명확한 요청은 중복 발송을 막기 위해 자동 재시도하지 않습니다.

## 운영 연동

1. Firestore의 `eventReminderDate` 컬렉션 그룹 인덱스를 배포하고 준비 상태를 확인합니다.
2. 운영 서버의 Node 24 환경에 프로젝트 의존성을 설치하고, Firestore를 읽고 발송 이력을 쓸 수 있는 Application Default Credentials를 연결합니다. `GOOGLE_CLOUD_PROJECT`에는 미니앱의 Firestore 프로젝트를 설정합니다.
3. `node scripts/send-event-reminders.mjs`로 대상 건수와 Firestore 연결을 확인합니다.
4. 앱인토스 발송 요금과 운영 환경을 확인한 뒤, 서버의 `TOSS_MTLS_CERT_PATH` 및 `TOSS_MTLS_KEY_PATH`에 해당 미니앱의 서버용 mTLS 인증서와 개인키 경로를 설정합니다. 발송 작업은 `node scripts/send-event-reminders.mjs --send`를 매일 실행하도록 예약합니다.
5. 발송 환경을 검증한 뒤 `VITE_EVENT_REMINDERS_ENABLED=true`를 적용한 미니앱 번들을 출시합니다.
