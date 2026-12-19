require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mqttService = require("./mqtt/mqttService");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors()); // Required so Vue (localhost:5173) can call Express (localhost:3000)
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Underpass Control MQTT API", status: "running" });
});

app.get("/api/telemetry", async (req, res) => {
  if (mqttService.store.latest) {
    return res.json({
      status: mqttService.store.deviceStatus,
      data: mqttService.store.latest,
    });
  }
  try {
    const [rawTel, rawStatus] = await Promise.all([
      mqttService.readRetained(mqttService.topics.telemetry),
      mqttService.readRetained(mqttService.topics.status),
    ]);
    if (!rawTel) {
      return res.json({
        status: rawStatus || mqttService.store.deviceStatus || "offline",
        data: null,
      });
    }
    res.json({
      status: rawStatus || "unknown",
      data: mqttService.formatTelemetry(rawTel),
    });
  } catch (err) {
    res.status(502).json({ error: "Broker error: " + err.message });
  }
});

app.post("/api/command", async (req, res) => {
  try {
    await mqttService.publishCommand(req.body);
    res.json({ ok: true, sent: req.body });
  } catch (err) {
    res.status(502).json({ error: "Broker error: " + err.message });
  }
});

if (process.env.VERCEL !== "1") {
  mqttService.start();
  app.listen(PORT, () => console.log(`API running at http://localhost:${PORT}`));
}

module.exports = app;