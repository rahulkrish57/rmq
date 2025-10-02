// src/rabbit.js
const amqp = require("amqplib");
const pino = require("pino");
const logger = pino({ level: process.env.LOG_LEVEL || "info" });

const RABBIT_URL = process.env.RABBITMQ_URL || "amqp://localhost:5672";
const QUEUE = process.env.QUEUE_NAME || "data_queue";

let conn = null;
let pubChannel = null;

async function connectWithRetry(retries = 0) {
  try {
    conn = await amqp.connect(RABBIT_URL);
    conn.on("error", (err) => {
      logger.error({ msg: "Rabbit connection error", err });
    });
    conn.on("close", () => {
      logger.warn("Rabbit connection closed — will reconnect");
      setTimeout(() => connectWithRetry(), 2000);
    });
    logger.info("Connected to RabbitMQ");
    return conn;
  } catch (err) {
    logger.warn({ msg: "Rabbit connect failed, retrying", err, retries });
    await new Promise((res) => setTimeout(res, Math.min(5000, 1000 * (retries + 1))));
    return connectWithRetry(retries + 1);
  }
}

async function createPublisherChannel() {
  if (!conn) await connectWithRetry();
  // confirm channel to receive publisher confirms
  pubChannel = await conn.createConfirmChannel();
  await pubChannel.assertQueue(QUEUE, { durable: true });
  return pubChannel;
}

async function getConsumerChannel() {
  if (!conn) await connectWithRetry();
  const channel = await conn.createChannel();
  await channel.assertQueue(QUEUE, { durable: true });
  return channel;
}

async function publishMessage(obj) {
  if (!pubChannel) await createPublisherChannel();
  const buf = Buffer.from(JSON.stringify(obj));
  // persistent: true ensures message is written to disk by rabbit when possible
  return new Promise((resolve, reject) => {
    pubChannel.sendToQueue(QUEUE, buf, { persistent: true }, (err, ok) => {
      if (err) {
        logger.error({ msg: "Publish failed", err });
        return reject(err);
      }
      logger.info("Message published and confirmed by broker");
      resolve(ok);
    });
  });
}

module.exports = {
  connectWithRetry,
  createPublisherChannel,
  getConsumerChannel,
  publishMessage,
  QUEUE
};
