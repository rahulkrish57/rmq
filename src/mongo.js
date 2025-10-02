// src/mongo.js
const mongoose = require("mongoose");
const pino = require("pino");
const logger = pino({ level: process.env.LOG_LEVEL || "info" });

const MONGODB_URL = process.env.MONGODB_URL || "mongodb://localhost:27017/rabbit_demo";

async function connectMongo(retries = 0) {
  try {
    await mongoose.connect(MONGODB_URL, {
      dbName: "rabbit_demo",
      autoIndex: true
    });
    logger.info("Connected to MongoDB");
  } catch (err) {
    logger.warn({ msg: "Mongo connection failed", err, retries });
    await new Promise((res) => setTimeout(res, Math.min(5000, 1000 * (retries + 1))));
    return connectMongo(retries + 1);
  }
}

module.exports = {
  connectMongo,
  mongoose
};
