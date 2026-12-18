import { match, strictEqual } from "node:assert";
import { spawnSync } from "node:child_process";
import process from "node:process";
import { test } from "node:test";
import { fileURLToPath, URL } from "node:url";

const script = fileURLToPath(new URL("./send-event-reminders.mjs", import.meta.url));

function check(args, env, message) {
  // No project or credentials, even if the guard regresses.
  const result = spawnSync(process.execPath, [script, ...args], { env, encoding: "utf8" });
  strictEqual(result.status, 1);
  match(result.stderr, message);
}

test("무료 확인 전 운영 조회와 발송 차단", () => {
  check([], {}, /EVENT_REMINDERS_FREE_CONFIRMED/);
  check(["--send"], { EVENT_REMINDERS_FREE_CONFIRMED: "false" }, /EVENT_REMINDERS_FREE_CONFIRMED/);
});

test("무료 확인 후에도 프로젝트 설정 필수", () => {
  check([], { EVENT_REMINDERS_FREE_CONFIRMED: "true" }, /GOOGLE_CLOUD_PROJECT is required/);
});

test("에뮬레이터에서 실제 발송 차단", () => {
  check(["--send"], { FIRESTORE_EMULATOR_HOST: "localhost:8080", GOOGLE_CLOUD_PROJECT: "demo-test" },
    /Live sending requires the production database/);
});
