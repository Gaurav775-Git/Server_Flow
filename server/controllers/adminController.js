const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { query, pool } = require("../config/db");
const {
  getRecentAdminActivity,
  recordAdminActivitySafely,
} = require("../utils/adminActivity");

const ADMIN_COOKIE = "serverflow_admin";
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  path: "/",
};

const adminLogin = (req, res) => {
  const expectedPassword = process.env.ADMIN_PASSWORD;
  if (!expectedPassword || !process.env.JWT_SECRET) {
    return res.status(503).json({
      success: false,
      message: "Admin access is not configured on the server.",
    });
  }

  const password = req.body?.password;
  if (typeof password !== "string" || !password) {
    return res.status(400).json({
      success: false,
      message: "Password is required.",
    });
  }

  const expectedHash = crypto.createHash("sha256").update(expectedPassword).digest();
  const passwordHash = crypto.createHash("sha256").update(password).digest();
  if (!crypto.timingSafeEqual(passwordHash, expectedHash)) {
    return res.status(401).json({
      success: false,
      message: "Incorrect admin password.",
    });
  }

  const token = jwt.sign({ role: "admin", scope: "admin" }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });
  res.cookie(ADMIN_COOKIE, token, {
    ...COOKIE_OPTIONS,
    maxAge: 60 * 60 * 1000,
  });
  return res.json({ success: true });
};

const adminLogout = (_req, res) => {
  res.clearCookie(ADMIN_COOKIE, COOKIE_OPTIONS);
  return res.json({ success: true });
};

const getAdminOverview = async (_req, res) => {
  try {
    const [users, projects] = await Promise.all([
      query(
        `SELECT u.id, u.name, u.email, u.role, u.is_active, u.created_at,
                COUNT(p.id)::int AS project_count
         FROM users u
         LEFT JOIN projects p ON p.user_id = u.id
         GROUP BY u.id
         ORDER BY u.created_at DESC`
      ),
      query(
        `SELECT p.id, p.name, p.description, p.status, p.created_at,
                p.updated_at, p.cloudinary_url,
                u.id AS user_id, u.name AS user_name, u.email AS user_email
         FROM projects p
         LEFT JOIN users u ON u.id = p.user_id
         ORDER BY p.updated_at DESC`
      ),
    ]);

    return res.json({
      success: true,
      data: {
        users: users.rows,
        projects: projects.rows,
      },
    });
  } catch (err) {
    console.error("Get admin overview error:", err.message);
    return res.status(500).json({
      success: false,
      message: "Unable to load admin data.",
    });
  }
};

const getAdminActivity = async (_req, res) => {
  try {
    const result = await getRecentAdminActivity();
    return res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error("Get admin activity error:", err.message);
    return res.status(500).json({
      success: false,
      message: "Unable to load activity history.",
    });
  }
};

const getAdminHealth = async (_req, res) => {
  const startedAt = Date.now();
  try {
    const connection = await query("SELECT NOW() AS database_time");
    const databaseLatencyMs = Date.now() - startedAt;
    let missingTables = [];
    let schemaStatus = "ready";
    let stats = null;
    let statsError = null;

    try {
      const tableCheck = await query(
        `SELECT to_regclass('users') IS NOT NULL AS users_available,
                to_regclass('projects') IS NOT NULL AS projects_available`
      );
      missingTables = Object.entries(tableCheck.rows[0])
        .filter(([, available]) => !available)
        .map(([table]) => table.replace("_available", ""));
      schemaStatus = missingTables.length ? "incomplete" : "ready";
    } catch (err) {
      console.error("Get admin health schema check error:", err.message);
      schemaStatus = "check_failed";
      statsError = "Database responded, but application tables could not be inspected.";
    }

    if (schemaStatus === "ready") {
      try {
        const counts = await query(
          `SELECT (SELECT COUNT(*)::int FROM users) AS user_count,
                  (SELECT COUNT(*)::int FROM projects) AS project_count`
        );
        stats = counts.rows[0];
      } catch (err) {
        console.error("Get admin health data counts error:", err.message);
        statsError = "Application tables are reachable, but record counts could not be read.";
      }
    }

    return res.json({
      success: true,
      data: {
        api: "online",
        database: "online",
        database_time: connection.rows[0].database_time,
        database_latency_ms: databaseLatencyMs,
        schema_status: schemaStatus,
        missing_tables: missingTables,
        stats_error: statsError,
        user_count: stats?.user_count ?? null,
        project_count: stats?.project_count ?? null,
        pool: {
          total: pool.totalCount,
          idle: pool.idleCount,
          waiting: pool.waitingCount,
        },
        uptime_seconds: Math.floor(process.uptime()),
      },
    });
  } catch (err) {
    console.error("Get admin health error:", err.message);
    return res.status(503).json({
      success: false,
      data: {
        api: "online",
        database: "offline",
        database_error_code: err.code || "query_failed",
        pool: {
          total: pool.totalCount,
          idle: pool.idleCount,
          waiting: pool.waitingCount,
        },
        uptime_seconds: Math.floor(process.uptime()),
      },
      message: "The API is running, but it could not complete a database query.",
    });
  }
};

const setUserActive = async (req, res) => {
  const { active } = req.body || {};
  if (typeof active !== "boolean") {
    return res.status(400).json({
      success: false,
      message: "Account status must be a boolean.",
    });
  }

  try {
    const result = await query(
      `UPDATE users
       SET is_active = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING id, name, email, is_active`,
      [active, req.params.id]
    );
    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    const user = result.rows[0];
    await recordAdminActivitySafely({
      eventType: active ? "user_reactivated" : "user_suspended",
      summary: `Account ${active ? "reactivated" : "suspended"}: ${user.name} (${user.email})`,
      entityType: "user",
      entityId: user.id,
    });
    return res.json({ success: true, data: user });
  } catch (err) {
    console.error("Update admin user status error:", err.message);
    return res.status(500).json({
      success: false,
      message: "Unable to update account status.",
    });
  }
};

const setProjectArchived = async (req, res) => {
  const { archived } = req.body || {};
  if (typeof archived !== "boolean") {
    return res.status(400).json({
      success: false,
      message: "Archive status must be a boolean.",
    });
  }

  try {
    const result = await query(
      `UPDATE projects
       SET status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING id, name, status`,
      [archived ? "archived" : "active", req.params.id]
    );
    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: "Project not found." });
    }

    const project = result.rows[0];
    await recordAdminActivitySafely({
      eventType: archived ? "project_archived" : "project_restored",
      summary: `Project ${archived ? "archived" : "restored"}: ${project.name}`,
      entityType: "project",
      entityId: project.id,
    });
    return res.json({ success: true, data: project });
  } catch (err) {
    console.error("Update admin project status error:", err.message);
    return res.status(500).json({
      success: false,
      message: "Unable to update project status.",
    });
  }
};

module.exports = {
  adminLogin,
  adminLogout,
  getAdminOverview,
  getAdminActivity,
  getAdminHealth,
  setUserActive,
  setProjectArchived,
  ADMIN_COOKIE,
};
