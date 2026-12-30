require("dotenv").config();
const jwt = require("jsonwebtoken");
const { query } = require("../config/db");
const verifyToken = async (req, res, next) => {
  try {
    const token = req.cookies.token;
    if (!token) {
      return res.status(401).json({
        success: false,
        message: "token is not provided",
      });
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    let account;
    try {
      account = await query("SELECT is_active FROM users WHERE id = $1", [decoded.id]);
    } catch (err) {
      console.error("Verify account status error:", err.message);
      return res.status(503).json({
        success: false,
        message: "Unable to verify account status.",
      });
    }
    if (!account.rows.length || account.rows[0].is_active === false) {
      return res.status(401).json({
        success: false,
        message: "Account is inactive or no longer available.",
      });
    }
    req.user = decoded;
    return next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: "invalid or expired token",
    });
  }
};
module.exports = { verifyToken };
