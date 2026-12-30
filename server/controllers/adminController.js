const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { query } = require("../config/db");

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
        `SELECT u.id, u.name, u.email, u.role, u.created_at,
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

module.exports = { adminLogin, adminLogout, getAdminOverview, ADMIN_COOKIE };
