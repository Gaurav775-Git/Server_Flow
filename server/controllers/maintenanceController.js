const { query } = require("../config/db");
const { recordAdminActivitySafely } = require("../utils/adminActivity");

let settingsReady;

const ensureSettingsTable = () => {
  if (!settingsReady) {
    settingsReady = query(
      `CREATE TABLE IF NOT EXISTS server_settings (
         id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
         maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
         updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
       )`
    )
      .then(() =>
        query(
          `INSERT INTO server_settings (id, maintenance_mode)
           VALUES (1, FALSE)
           ON CONFLICT (id) DO NOTHING`
        )
      )
      .catch((err) => {
        settingsReady = null;
        throw err;
      });
  }
  return settingsReady;
};

const getMaintenanceStatus = async (_req, res) => {
  try {
    await ensureSettingsTable();
    const result = await query(
      "SELECT maintenance_mode FROM server_settings WHERE id = 1"
    );
    return res.json({
      success: true,
      enabled: result.rows[0].maintenance_mode,
    });
  } catch (err) {
    console.error("Get maintenance status error:", err.message);
    return res.status(500).json({
      success: false,
      message: "Unable to read maintenance status.",
    });
  }
};

const setMaintenanceStatus = async (req, res) => {
  const { enabled } = req.body || {};
  if (typeof enabled !== "boolean") {
    return res.status(400).json({
      success: false,
      message: "Maintenance status must be a boolean.",
    });
  }

  try {
    await ensureSettingsTable();
    const result = await query(
      `UPDATE server_settings
       SET maintenance_mode = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = 1
       RETURNING maintenance_mode`,
      [enabled]
    );
    await recordAdminActivitySafely({
      eventType: enabled ? "maintenance_enabled" : "maintenance_disabled",
      summary: `Maintenance mode ${enabled ? "enabled" : "disabled"}`,
      entityType: "setting",
      entityId: "maintenance_mode",
    });
    return res.json({
      success: true,
      enabled: result.rows[0].maintenance_mode,
    });
  } catch (err) {
    console.error("Update maintenance status error:", err.message);
    return res.status(500).json({
      success: false,
      message: "Unable to update maintenance status.",
    });
  }
};

module.exports = { getMaintenanceStatus, setMaintenanceStatus };
