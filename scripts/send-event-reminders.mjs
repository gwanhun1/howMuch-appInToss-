import { Buffer } from "node:buffer";
import console from "node:console";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { request } from "node:https";
import process from "node:process";
import { deleteApp, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import {
  EVENT_REMINDER_TEMPLATE, getEventReminderWindow, isEventReminderType,
} from "../src/utils/eventReminder.ts";

function sendReminder(anonymousKey, tls) {
  const body = JSON.stringify({ templateSetCode: EVENT_REMINDER_TEMPLATE, context: {} });
  return new Promise((resolve, reject) => {
    const req = request("https://apps-in-toss-api.toss.im/api-partner/v1/apps-in-toss/messenger/send-message", {
      ...tls,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body),
        "x-anon-key": anonymousKey,
      },
    }, (response) => {
      let data = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => { data += chunk; });
      response.on("error", reject);
      response.on("end", () => {
        try {
          const result = JSON.parse(data);
          if (response.statusCode === 200 && result.resultType === "SUCCESS") {
            resolve(result.success?.msgCount > 0 ? "sent" : "undelivered");
          } else {
            resolve("rejected");
          }
        } catch {
          reject(new Error("Unreadable response from Apps in Toss"));
        }
      });
    });
    req.setTimeout(10_000, () => req.destroy(new Error("Apps in Toss request timed out")));
    req.on("error", reject);
    req.end(body);
  });
}

function getRecipient(snapshot) {
  const tossId = snapshot.data()?.tossId;
  if (typeof tossId !== "string" || !/^toss-[\x21-\x7e]+$/.test(tossId)) return null;
  const digest = createHash("sha256").update(tossId).digest("hex");
  return snapshot.id === `key_${digest}` ? tossId.slice(5) : null;
}

export async function dispatchReminders(db, { eventDate, send }) {
  const counts = { eligible: 0, sent: 0, undelivered: 0, rejected: 0, unknown: 0 };
  const seen = new Set();
  const query = db.collectionGroup("records").where("eventReminderDate", "==", eventDate);
  for await (const snapshot of query.stream()) {
    const userRef = snapshot.ref.parent.parent;
    if (!userRef || userRef.parent.path !== "users" || seen.has(userRef.id)) continue;
    const dateIsCurrent = (record) => record?.eventReminderDate === eventDate &&
      record.date === eventDate && isEventReminderType(record.type);
    if (!dateIsCurrent(snapshot.data())) continue;

    // Record one attempt per user and event date before contacting Toss. A timeout
    // may have delivered the message, so an uncertain result must not be resent.
    const receipt = db.collection("eventReminderDeliveries").doc(`${userRef.id}_${eventDate}`);
    if (!send) {
      if (!getRecipient(await userRef.get()) || (await receipt.get()).exists) continue;
      seen.add(userRef.id);
      counts.eligible++;
      continue;
    }

    const recipient = await db.runTransaction(async (transaction) => {
      const [currentRecord, user, delivery] = await transaction.getAll(snapshot.ref, userRef, receipt);
      if (delivery.exists || !dateIsCurrent(currentRecord.data())) return null;
      const key = getRecipient(user);
      if (key) transaction.create(receipt, { eventDate, status: "attempted", attemptedAt: FieldValue.serverTimestamp() });
      return key;
    });
    if (!recipient) continue;
    seen.add(userRef.id);
    counts.eligible++;
    let status;
    try {
      status = await send(recipient);
    } catch {
      status = "unknown";
    }
    counts[status]++;
    await receipt.update({ status, completedAt: FieldValue.serverTimestamp() });
  }
  return counts;
}

async function main() {
  const sendEnabled = process.argv.includes("--send");
  if (!process.env.FIRESTORE_EMULATOR_HOST && process.env.EVENT_REMINDERS_FREE_CONFIRMED !== "true") {
    throw new Error("Production reminders require EVENT_REMINDERS_FREE_CONFIRMED=true");
  }
  const { eventDate, hour } = getEventReminderWindow();
  const projectId = process.env.GOOGLE_CLOUD_PROJECT;
  if (!projectId) throw new Error("GOOGLE_CLOUD_PROJECT is required");
  if (sendEnabled && process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("Live sending requires the production database");
  }
  if (sendEnabled && (hour < 9 || hour >= 21)) {
    console.log("No reminders sent outside 09:00–21:00 Asia/Seoul.");
    return;
  }
  const tls = sendEnabled ? {
    cert: readFileSync(process.env.TOSS_MTLS_CERT_PATH ?? ""),
    key: readFileSync(process.env.TOSS_MTLS_KEY_PATH ?? ""),
  } : null;
  const app = initializeApp({ projectId });
  try {
    const counts = await dispatchReminders(getFirestore(app), {
      eventDate,
      send: tls ? (recipient) => sendReminder(recipient, tls) : null,
    });
    console.log(JSON.stringify({ mode: tls ? "send" : "preview", eventDate, ...counts }));
    if (counts.rejected || counts.unknown) process.exitCode = 1;
  } finally {
    await deleteApp(app);
  }
}

if (import.meta.main) await main();
