// src/models/Data.js
const mongoose = require("mongoose");

const DataSchema = new mongoose.Schema({
  payload: { type: mongoose.Schema.Types.Mixed, required: true },
  createdAt: { type: Date, default: Date.now },
  processedAt: { type: Date }
});

module.exports = mongoose.model("Data", DataSchema);
