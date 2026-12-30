const { query } = require("../config/db");

let activityTableReady;

const ensureActivityTable = () => {
  if (!activityTableReady) {
    activityTableReady = query(
      `CREATE TABLE IF NOT EXISTS admin_activity (
         id BIGSERIAL PRIMARY KEY,
         event_type VARCHAR(60) NOT NULL,
         summary TEXT NOT NULL,
         entity_type VARCHAR(30),
         entity_id TEXT,
         created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
       )`
    ).catch((err) => {
      activityTableReady = null;
      throw err;
    });
  }
  return activityTableReady;
};

const recordAdminActivity = async ({ eventType, summary, entityType, entityId }) => {
  await ensureActivityTable();
  await query(
    `INSERT INTO admin_activity (event_type, summary, entity_type, entity_id)
     VALUES ($1, $2, $3, $4)`,
    [eventType, summary, entityType || null, entityId == null ? null : String(entityId)]
  );
};

const recordAdminActivitySafely = async (event) => {
  try {
    await recordAdminActivity(event);
  } catch (err) {
    console.error("Record admin activity error:", err.message);
  }
};

const getRecentAdminActivity = async (limit = 50) => {
  await ensureActivityTable();
  return query(
    `SELECT id, event_type, summary, entity_type, entity_id, created_at
     FROM admin_activity
     ORDER BY created_at DESC, id DESC
     LIMIT $1`,
    [limit]
  );
};

module.exports = {
  recordAdminActivity,
  recordAdminActivitySafely,
  getRecentAdminActivity,
};
