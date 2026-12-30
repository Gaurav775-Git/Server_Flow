const express = require("express");
const { getMaintenanceStatus } = require("../controllers/maintenanceController");

const router = express.Router();

router.get("/", getMaintenanceStatus);

module.exports = router;
