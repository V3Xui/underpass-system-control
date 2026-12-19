const COLLECTION = "underpass_telemetry";
const MAX_MEMORY = 200;

let db = null;
let firestoreChecked = false;
const memoryHistory = [];

function getDb() {
  if (firestoreChecked) return db;
  firestoreChecked = true;

  const b64 = process.env.FIREBASE_SERVICE_ACCOUNT_B64;
  if (!b64) return null;

  try {
    const { initializeApp, getApps, cert } = require("firebase-admin/app");
    const { getFirestore } = require("firebase-admin/firestore");
    const serviceAccount = JSON.parse(
      Buffer.from(b64, "base64").toString("utf8")
    );
    if (getApps().length === 0) {
      initializeApp({ credential: cert(serviceAccount) });
    }
    db = getFirestore();
  } catch (err) {
    console.warn("Firebase unavailable, using in-memory history:", err.message);
    db = null;
  }
  return db;
}

function normalizeSample(data) {
  const parsedTs = data.updatedAt ? Date.parse(data.updatedAt) : Date.now();
  const ts = Number.isNaN(parsedTs) ? Date.now() : parsedTs;
  return {
    bucketId: String(Math.floor(ts / 2000)),
    record: {
      ts,
      updatedAt: new Date(ts).toISOString(),
      distanceCm: Number(data.distanceCm ?? -1),
      waterLevel: Number(data.waterLevel ?? 0),
      gatesClosed: Boolean(data.gatesClosed),
      manualGateClosed: Boolean(data.manualGateClosed),
      ldrValue: Number(data.ldrValue ?? 0),
      lightsOn: Boolean(data.lightsOn),
      manualLightsOn: Boolean(data.manualLightsOn),
      manualWaterDemo: Number(data.manualWaterDemo ?? 0),
    },
  };
}

async function saveSample(data) {
  if (!data) return;
  const { bucketId, record } = normalizeSample(data);
  const firestore = getDb();

  if (!firestore) {
    const last = memoryHistory[memoryHistory.length - 1];
    if (last && String(Math.floor(last.ts / 2000)) === bucketId) {
      memoryHistory[memoryHistory.length - 1] = record;
    } else {
      memoryHistory.push(record);
      if (memoryHistory.length > MAX_MEMORY) {
        memoryHistory.splice(0, memoryHistory.length - MAX_MEMORY);
      }
    }
    return;
  }

  await firestore.collection(COLLECTION).doc(bucketId).set(record);
}

async function getHistory(limit = 60) {
  const firestore = getDb();
  if (!firestore) {
    return memoryHistory.slice(-limit);
  }

  const snap = await firestore
    .collection(COLLECTION)
    .orderBy("ts", "desc")
    .limit(limit)
    .get();

  return snap.docs.map((doc) => doc.data()).reverse();
}

async function clearHistory() {
  const firestore = getDb();
  if (!firestore) {
    const count = memoryHistory.length;
    memoryHistory.length = 0;
    return count;
  }

  let deleted = 0;
  while (true) {
    const snap = await firestore.collection(COLLECTION).limit(200).get();
    if (snap.empty) break;
    const batch = firestore.batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    deleted += snap.size;
  }
  return deleted;
}

module.exports = { saveSample, getHistory, clearHistory };