const express = require("express");
const {
  adminLogin,
  adminLogout,
  getAdminOverview,
} = require("../controllers/adminController");
const {
  verifyAdmin,
  verifyAdminOrigin,
} = require("../middlewares/adminMiddleware");

const router = express.Router();

router.use(verifyAdminOrigin);
router.post("/login", adminLogin);
router.post("/logout", verifyAdmin, adminLogout);
router.get("/overview", verifyAdmin, getAdminOverview);

module.exports = router;
