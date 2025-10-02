// src/worker.js
const pino = require("pino");
const { getConsumerChannel, connectWithRetry, QUEUE } = require("./rabbit");
const { connectMongo } = require("./mongo");
const DataModel = require("./models/data");

const logger = pino({ level: process.env.LOG_LEVEL || "info" });

async function startWorker() {
  await connectWithRetry();
  await connectMongo();
  const channel = await getConsumerChannel();

  // Prefetch (fair dispatch) — one message at a time (adjust to desired concurrency)
  const PREFETCH = parseInt(process.env.PREFETCH || "1", 10);
  channel.prefetch(PREFETCH);

  logger.info(`Worker consuming from queue ${QUEUE}`);
  channel.consume(
    QUEUE,
    async (msg) => {
      if (!msg) return;
      const content = msg.content.toString();
      let dataObj;
      try {
        dataObj = JSON.parse(content);
      } catch (err) {
        logger.error({ err, raw: content }, "Invalid JSON — rejecting message");
        // reject and drop: do not requeue malformed message
        channel.reject(msg, false);
        return;
      }

      try {
        // Save to Mongo
        const doc = new DataModel({
          payload: dataObj.payload,
          processedAt: new Date()
        });
        await doc.save();
        logger.info({ id: doc._id }, "Saved to Mongo — acking message");
        channel.ack(msg);
      } catch (err) {
        logger.error({ err }, "Failed writing to Mongo — nack and requeue");
        // Nack and requeue so another worker / same worker later tries
        channel.nack(msg, false, true);
      }
    },
    {
      noAck: false
    }
  );
}

startWorker().catch((err) => {
  logger.error(err, "Worker failed");
  process.exit(1);
});
