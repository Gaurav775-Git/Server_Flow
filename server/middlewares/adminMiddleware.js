const jwt = require("jsonwebtoken");
const { ADMIN_COOKIE } = require("../controllers/adminController");

const verifyAdmin = (req, res, next) => {
  try {
    const token = req.cookies[ADMIN_COOKIE];
    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Admin authentication required.",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.scope !== "admin" || decoded.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Admin access required.",
      });
    }
    return next();
  } catch (_err) {
    return res.status(401).json({
      success: false,
      message: "Admin session is invalid or expired.",
    });
  }
};

const verifyAdminOrigin = (req, res, next) => {
  const origin = req.get("origin");
  if (!origin) return next();

  const allowedOrigins = new Set([
    ...(process.env.CLIENT_ORIGIN || "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
    "http://localhost:5173",
    "http://127.0.0.1:5173",
  ]);
  if (!allowedOrigins.has(origin)) {
    return res.status(403).json({
      success: false,
      message: "This origin is not allowed to access admin data.",
    });
  }
  return next();
};

module.exports = { verifyAdmin, verifyAdminOrigin };
