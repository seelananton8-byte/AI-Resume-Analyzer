require("dotenv").config({ quiet: true });

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const cookieParser = require("cookie-parser");
const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const resumeRoutes = require("./routes/resumeRoutes");
const analysisRoutes = require("./routes/analysisRoutes");
const userRoutes = require("./routes/userRoutes");
const { startCleanupJob } = require("./utils/cleanup");
const http = require("http");
const { initSocket } = require("./socket");

for (const key of ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"]) {
  if (!process.env[key]) {
    console.error(`${key} is missing in backend/.env`);
    process.exit(1);
  }
}

const app = express();

// Render runs the app behind a proxy. Needed to see the real client IP
// (used by the rate limiters below).
app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS) || 1);

app.use(helmet());

// CLIENT_URL can hold several origins separated by commas
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.get("/", (req, res) => {
  res.json({ message: "AI Resume Analyzer Backend is running!" });
});

// Defined before the limiters so health checks are never blocked
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many requests. Please slow down." },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many attempts. Please try again in 15 minutes." },
});

const resetEmailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) => String(req.body.email).toLowerCase().trim(),
  skip: (req) => typeof req.body?.email !== "string",
  message: {
    message:
      "Too many reset requests for this email. Please try again in an hour.",
  },
});

app.use("/api", apiLimiter);
app.use(
  [
    "/api/auth/login",
    "/api/auth/register",
    "/api/auth/google",
    "/api/auth/forgot-password",
    "/api/auth/reset-password",
  ],
  authLimiter
);
app.use("/api/auth/forgot-password", resetEmailLimiter);

app.use("/api/auth", authRoutes);
app.use("/api/resumes", resumeRoutes);
app.use("/api/analyses", analysisRoutes);
app.use("/api/users", userRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// Error handler
app.use((err, req, res, _next) => {
  // Upload errors (file too large, wrong field name...)
  if (err.name === "MulterError") {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res
        .status(413)
        .json({ message: "File is too large. Maximum size is 5 MB." });
    }
    return res.status(400).json({ message: "Invalid file upload." });
  }

  // Mongoose validation error (e.g. invalid email format)
  if (err.name === "ValidationError") {
    const message = Object.values(err.errors)
      .map((e) => e.message)
      .join(", ");
    return res.status(400).json({ message });
  }

  // Duplicate key (email already exists)
  if (err.code === 11000) {
    return res
      .status(409)
      .json({ message: "An account with this email already exists" });
  }

  console.error(err);
  res.status(err.status || 500).json({
    message: err.status ? err.message : "Server error",
  });
});

if (require.main === module) {
  const PORT = process.env.PORT || 5000;

  const server = http.createServer(app);
  initSocket(server, allowedOrigins);

  connectDB().then(() => {
    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      startCleanupJob();
    });
  });
}

module.exports = app;