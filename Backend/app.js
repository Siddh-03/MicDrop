// 1. IMPORTS & CONFIG
require("dotenv").config();
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const mongoose = require("mongoose");
const port = process.env.PORT || 3000;
const mongoUrl = process.env.MONGO_URL;

// Import Routes and Socket Handler
const authRoutes = require("./routes/authRoutes");
const sessionRoutes = require("./routes/sessionRoutes");
const initializeSocket = require("./socket/socketHandler");

// CORS_ORIGIN is the frontend URL. Several URLs can be given, comma separated.
const allowedOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const corsOrigin =
  allowedOrigins.length > 1 ? allowedOrigins : allowedOrigins[0];

if (!process.env.JWT_SECRET) {
  console.warn("⚠️  JWT_SECRET is not set. Login and signup will fail.");
}
if (!allowedOrigins.length) {
  console.warn("⚠️  CORS_ORIGIN is not set. Browsers will block the frontend.");
}

// 2. INITIALIZE APP & DATABASE
if (mongoUrl) {
  mongoose
    .connect(mongoUrl, {})
    .then(() => console.log("✅ Connected to MongoDB"))
    .catch((err) => console.error("❌ MongoDB Connection Error:", err));
} else {
  console.error("❌ MONGO_URL is not set. The API cannot reach a database.");
}
const app = express();
const server = http.createServer(app);

// 3. INITIALIZE SOCKET.IO
const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

// Pass the io instance to the socket handler, and expose it to controllers
// (req.app.get("io")) so they can announce session start / end.
initializeSocket(io);
app.set("io", io);

// 4. MIDDLEWARE
app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
  })
);
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

// 5. MOUNT ROUTES
app.get("/", (req, res) => {
  res.json({ status: "ok", service: "MicDrop API" });
});
app.use("/api/auth", authRoutes);
app.use("/api/sessions", sessionRoutes);

app.use((req, res) => {
  res.status(404).json({ message: "Route not found." });
});

// Malformed JSON bodies and anything else unexpected end up here.
app.use((err, req, res, next) => {
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Invalid JSON body." });
  }
  console.error("Unhandled error:", err);
  res.status(err?.status || 500).json({ message: "Server error." });
});

// 6. START SERVER
server.listen(port, () => {
  console.log(`🚀 Server is listening on port ${port}`);
});
