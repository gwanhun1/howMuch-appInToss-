import { deepStrictEqual, strictEqual } from "node:assert";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { dispatchReminders } from "./send-event-reminders.mjs";

const eventDate = "2027-01-01";
const record = { date: eventDate, eventReminderDate: eventDate, type: "축의금" };

function fixture(current = record) {
  const id = "key_" + createHash("sha256").update("toss-test").digest("hex");
  const user = { id, data: () => ({ tossId: "toss-test" }) };
  const parent = { id, parent: { path: "users" }, get: async () => user };
  const snapshot = { ref: { parent: { parent } }, data: () => record };
  const receipt = {
    exists: false,
    get: async () => receipt,
    update: async ({ status }) => { receipt.status = status; },
  };
  const db = {
    collectionGroup: () => ({
      where(field, operator, value) {
        deepStrictEqual([field, operator, value], ["eventReminderDate", "==", eventDate]);
        return { stream: () => [snapshot, snapshot] };
      },
    }),
    collection: () => ({ doc: () => receipt }),
    runTransaction: (fn) => fn({
      getAll: async () => [{ data: () => current }, user, receipt],
      create: () => { receipt.exists = true; },
    }),
  };
  return { db, receipt };
}

test("미리보기는 이력을 남기지 않고 같은 사용자의 여러 일정은 재실행해도 한 번만 발송", async () => {
  const { db, receipt } = fixture();
  const calls = [];
  const send = async key => { calls.push(key); return "sent"; };
  strictEqual((await dispatchReminders(db, { eventDate })).eligible, 1);
  strictEqual(receipt.exists, false);
  strictEqual((await dispatchReminders(db, { eventDate, send })).sent, 1);
  strictEqual((await dispatchReminders(db, { eventDate, send })).eligible, 0);
  deepStrictEqual(calls, ["test"]);
});

test("조회 이후 삭제, 해제, 날짜 또는 유형 변경 시 발송 제외", async () => {
  for (const current of [null, { ...record, eventReminderDate: null },
    { ...record, date: "2027-01-02" }, { ...record, type: "용돈" }]) {
    const { db, receipt } = fixture(current);
    const result = await dispatchReminders(db, { eventDate, send: async () => "sent" });
    strictEqual(result.eligible, 0);
    strictEqual(receipt.exists, false);
  }
});

test("응답을 받지 못해도 재발송하지 않음", async () => {
  const { db, receipt } = fixture();
  const send = async () => { throw new Error("timeout"); };
  strictEqual((await dispatchReminders(db, { eventDate, send })).unknown, 1);
  strictEqual(receipt.status, "unknown");
  strictEqual((await dispatchReminders(db, { eventDate, send })).eligible, 0);
});
