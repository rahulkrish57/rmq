// src/api.js
const express = require("express");
const bodyParser = require("body-parser");
const pino = require("pino");
const { publishMessage, createPublisherChannel, connectWithRetry } = require("./rabbit");
const { connectMongo } = require("./mongo");

const logger = pino({ level: process.env.LOG_LEVEL || "info" });
const PORT = process.env.PORT || 3000;

async function start() {
  await connectWithRetry(); // ensure rabbit connection
  await createPublisherChannel(); // create confirm channel
  // connect mongo optionally if you want api to also log locally; not required for queueing
  await connectMongo();

  const app = express();
  app.use(bodyParser.json());

  // simple health
  app.get("/health", (req, res) => res.json({ ok: true }));

  // Add data endpoint
  app.post("/add-data", async (req, res) => {
    const payload = req.body;
    if (!payload) return res.status(400).json({ error: "payload required" });

    try {
      await publishMessage({ payload, meta: { createdAt: new Date().toISOString() } });
      // 202 — accepted, processing queued
      return res.status(202).json({ status: "queued" });
    } catch (err) {
      logger.error({ err }, "Failed to publish to queue");
      return res.status(500).json({ error: "failed to queue" });
    }
  });

  app.listen(PORT, () => {
    logger.info(`API listening on ${PORT}`);
  });
}

start().catch((err) => {
  logger.error(err, "API failed to start");
  process.exit(1);
});
