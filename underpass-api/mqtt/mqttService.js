const mqtt = require("mqtt");
function formatTelemetry(rawText) {
  return { ...JSON.parse(rawText), updatedAt: new Date().toISOString() };
}

const TOPIC_BASE = process.env.TOPIC_BASE || "pup/cpe/underpass";
const url = `mqtts://${process.env.MQTT_HOST}:${process.env.MQTT_PORT || 8883}`;
const options = {
  username: process.env.MQTT_USERNAME,
  password: process.env.MQTT_PASSWORD,
};

const topics = {
  telemetry: `${TOPIC_BASE}/telemetry`,
  command: `${TOPIC_BASE}/command`,
  status: `${TOPIC_BASE}/status`,
};

const store = { latest: null, deviceStatus: "unknown" };
let client = null;

function randomId(prefix) {
  return `${prefix}-${Math.random().toString(16).slice(2, 10)}`;
}

function start() {
  client = mqtt.connect(url, { ...options, clientId: randomId("underpass-srv") });

  client.on("connect", () => {
    console.log("Connected to EMQX:", url);
    client.subscribe([topics.telemetry, topics.status], { qos: 1 });
  });

  client.on("message", (topic, payload) => {
    const text = payload.toString();
    if (topic === topics.telemetry) {
      try {
        store.latest = formatTelemetry(text);
      } catch (_) {}
    }
    if (topic === topics.status) {
      store.deviceStatus = text;
    }
  });

  client.on("error", (err) => console.error("MQTT error:", err.message));
}

function connectOnce() {
  return mqtt.connectAsync(url, {
    ...options,
    clientId: randomId("underpass-vercel"),
    reconnectPeriod: 0,
    connectTimeout: 8000,
  });
}

async function publishCommand(cmdObj) {
  const payload = JSON.stringify(cmdObj);
  if (client && client.connected) {
    return client.publishAsync(topics.command, payload, { qos: 1 });
  }
  const once = await connectOnce();
  try {
    await once.publishAsync(topics.command, payload, { qos: 1 });
  } finally {
    await once.endAsync();
  }
}

async function readRetained(topic, waitMs = 2500) {
  const once = await connectOnce();
  try {
    const received = new Promise((resolve) => {
      const timer = setTimeout(() => resolve(null), waitMs);
      once.on("message", (t, payload) => {
        if (t === topic) {
          clearTimeout(timer);
          resolve(payload.toString());
        }
      });
    });
    await once.subscribeAsync(topic, { qos: 1 });
    return await received;
  } finally {
    await once.endAsync();
  }
}

module.exports = { start, publishCommand, readRetained, formatTelemetry, store, topics };