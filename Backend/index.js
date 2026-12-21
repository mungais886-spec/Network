
import "dotenv/config";
import express from "express";
import cors from "cors";
import leadershipRoutes from "./routes/leadership.js";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import leadershipAppointmentRoutes from "./routes/leadershipAppointments.js";
import pool from "./db.js";
import authRoutes from "./routes/auth.js";
import memberRoutes from "./routes/member.js";
import eventRoutes from "./routes/events.js";
import adminPermissionRoutes from "./routes/adminPermissions.js";
import financeRoutes from "./routes/finance.js";
import treasurerRoutes from "./routes/treasurer.js";
import requisitionRoutes from "./routes/requisitions.js";
import givingRoutes from "./routes/giving.js";

const app = express();

if (!process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET is missing.");
}

if (!process.env.FRONTEND_URL) {
  throw new Error("FRONTEND_URL is missing.");
}

const PORT = process.env.PORT || 3000;

const PgSession = connectPgSimple(session);

app.set("trust proxy", 1);

const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://192.168.150.169:5173",
  ...process.env.FRONTEND_URL.split(",").map((url) =>
    url.trim().replace(/\/$/, "")
  ),
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Origin not allowed by CORS."));
    },
    credentials: true,
  })
);

app.use(express.json());

app.use(
  session({
    store: new PgSession({
      pool,
      tableName: "session",
      createTableIfMissing: true,
    }),
    name: "church.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite:
        process.env.NODE_ENV === "production" ? "none" : "lax",
      maxAge: 1000 * 60 * 60 * 24,
    },
  })
);

app.use("/api/auth", authRoutes);
app.use("/api/member", memberRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/admin/permissions", adminPermissionRoutes);
app.use("/api/leadership", leadershipRoutes);
app.use("/api/leadership", leadershipAppointmentRoutes);
app.use("/api/finance", financeRoutes);
app.use("/api/requisitions", requisitionRoutes);
app.use("/api/treasurer", treasurerRoutes);
app.use("/api/giving", givingRoutes);

app.get("/", (req, res) => {
  res.send("Welcome to the church website backend");
});

app.get("/api/test", (req, res) => {
  res.json({
    success: true,
    message: "Frontend is connected to the backend.",
  });
});

app.get("/api/db-test", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT NOW() AS current_time, current_database() AS database_name"
    );

    return res.json({
      message: "PostgreSQL connected successfully",
      database: result.rows[0].database_name,
      time: result.rows[0].current_time,
    });
  } catch (error) {
    console.error("Database connection error:", error.message);

    return res.status(500).json({
      message: "Database connection failed",
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server listening on port ${PORT}`);
});
