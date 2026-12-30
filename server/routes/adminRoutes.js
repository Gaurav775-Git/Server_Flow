const express = require("express");
const {
  adminLogin,
  adminLogout,
  getAdminOverview,
} = require("../controllers/adminController");
const { setMaintenanceStatus } = require("../controllers/maintenanceController");
const {
  verifyAdmin,
  verifyAdminOrigin,
} = require("../middlewares/adminMiddleware");

const router = express.Router();

router.use(verifyAdminOrigin);
router.post("/login", adminLogin);
router.post("/logout", verifyAdmin, adminLogout);
router.get("/overview", verifyAdmin, getAdminOverview);
router.patch("/maintenance", verifyAdmin, setMaintenanceStatus);

module.exports = router;
