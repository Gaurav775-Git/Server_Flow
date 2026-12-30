const express = require("express");
const {
  adminLogin,
  adminLogout,
  getAdminOverview,
  getAdminActivity,
  getAdminHealth,
  setUserActive,
  setProjectArchived,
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
router.get("/activity", verifyAdmin, getAdminActivity);
router.get("/health", verifyAdmin, getAdminHealth);
router.patch("/maintenance", verifyAdmin, setMaintenanceStatus);
router.patch("/users/:id/status", verifyAdmin, setUserActive);
router.patch("/projects/:id/archive", verifyAdmin, setProjectArchived);

module.exports = router;
