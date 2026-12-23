import db from "../config/db.js";

const SCOPED_TABLES = [
  "trainings",
  "exercises",
  "user_completed_training",
];

/**
 * Memastikan kolom `admin_id` dan indeksnya tersedia pada tabel lama.
 * Juga mengisi `admin_id` turunan dari tabel induk jika belum terisi.
 */
export const ensureAdminScopeSchema = async () => {
  const schema = db.config.database;
  const [rows] = await db.query(
    `SELECT TABLE_NAME, COLUMN_NAME
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = :schema
       AND TABLE_NAME IN ('trainings', 'exercises', 'user_completed_training', 'program_schedules', 'training_programs')`,
    { replacements: { schema } }
  );

  const hasCol = (table, colName) =>
    rows.some((r) => r.TABLE_NAME === table && r.COLUMN_NAME === colName);

  for (const table of SCOPED_TABLES) {
    if (hasCol(table, "admin_id")) continue;
    await db.query(
      `ALTER TABLE \`${table}\`
       ADD COLUMN \`admin_id\` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL DEFAULT NULL,
       ADD INDEX \`idx_${table}_admin_id\` (\`admin_id\`)`
    );
  }

  // Kolom Jurnal Kepelatihan pada program_schedules
  if (!hasCol("program_schedules", "session_focus")) {
    await db.query(
      `ALTER TABLE \`program_schedules\`
       ADD COLUMN \`session_focus\` VARCHAR(255) NULL DEFAULT NULL AFTER \`notes\``
    );
  }
  if (!hasCol("program_schedules", "coach_evaluation")) {
    await db.query(
      `ALTER TABLE \`program_schedules\`
       ADD COLUMN \`coach_evaluation\` TEXT NULL DEFAULT NULL AFTER \`session_focus\``
    );
  }

  // Kolom Pemeriksaan & Umpan Balik Pelatih pada user_completed_training
  if (!hasCol("user_completed_training", "review_status")) {
    await db.query(
      `ALTER TABLE \`user_completed_training\`
       ADD COLUMN \`review_status\` ENUM('Pending','Approved','NeedsRevision') NOT NULL DEFAULT 'Pending' AFTER \`proof_video_id\``
    );
  }
  if (!hasCol("user_completed_training", "coach_feedback")) {
    await db.query(
      `ALTER TABLE \`user_completed_training\`
       ADD COLUMN \`coach_feedback\` TEXT NULL DEFAULT NULL AFTER \`review_status\``
    );
  }
  if (!hasCol("user_completed_training", "athlete_notes")) {
    await db.query(
      `ALTER TABLE \`user_completed_training\`
       ADD COLUMN \`athlete_notes\` TEXT NULL DEFAULT NULL AFTER \`coach_feedback\``
    );
  }
  if (!hasCol("user_completed_training", "reviewed_by")) {
    await db.query(
      `ALTER TABLE \`user_completed_training\`
       ADD COLUMN \`reviewed_by\` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL DEFAULT NULL AFTER \`coach_feedback\``
    );
  }
  if (!hasCol("user_completed_training", "reviewed_at")) {
    await db.query(
      `ALTER TABLE \`user_completed_training\`
       ADD COLUMN \`reviewed_at\` DATETIME NULL DEFAULT NULL AFTER \`reviewed_by\``
    );
  }

  await db.query(
    `UPDATE \`exercises\` e
     INNER JOIN \`trainings\` t ON t.id = e.training_id
     SET e.admin_id = t.admin_id
     WHERE e.admin_id IS NULL AND t.admin_id IS NOT NULL`
  );

  await db.query(
    `UPDATE \`user_completed_training\` uct
     INNER JOIN \`trainings\` t ON t.id = uct.training_id
     SET uct.admin_id = t.admin_id
     WHERE uct.admin_id IS NULL AND t.admin_id IS NOT NULL`
  );

  await db.query(
    `UPDATE \`user_completed_training\` uct
     INNER JOIN \`users\` u ON u.id = uct.user_id
     SET uct.admin_id = u.registered_by
     WHERE uct.admin_id IS NULL AND u.registered_by IS NOT NULL`
  );

  // Kolom Jurnal Umum (is_public) & class_id nullable pada training_programs
  if (!hasCol("training_programs", "is_public")) {
    await db.query(
      `ALTER TABLE \`training_programs\`
       ADD COLUMN \`is_public\` TINYINT(1) NOT NULL DEFAULT 0 AFTER \`seni_category_id\`,
       ADD INDEX \`idx_training_programs_public_status\` (\`is_public\`, \`status\`)`
    );
  }
  const [tpClassCol] = await db.query(
    `SELECT IS_NULLABLE FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = :schema AND TABLE_NAME = 'training_programs' AND COLUMN_NAME = 'class_id'`,
    { replacements: { schema } }
  );
  if (tpClassCol[0]?.IS_NULLABLE === "NO") {
    await db.query(
      `ALTER TABLE \`training_programs\`
       MODIFY COLUMN \`class_id\` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL DEFAULT NULL`
    );
  }

  // Backfill aman jika database lama baru memiliki 1 akun Admin
  await db.query(`
    CREATE TABLE IF NOT EXISTS \`session_attendances\` (
      \`id\` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
      \`program_id\` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
      \`program_schedule_id\` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
      \`user_id\` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
      \`admin_id\` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
      \`status\` ENUM('Hadir','Izin','Sakit','Alfa') NOT NULL DEFAULT 'Hadir',
      \`notes\` VARCHAR(255) NULL DEFAULT NULL,
      \`marked_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      \`createdAt\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      \`updatedAt\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (\`id\`),
      UNIQUE KEY \`uq_attendance_schedule_user\` (\`program_schedule_id\`, \`user_id\`),
      KEY \`idx_attendance_program\` (\`program_id\`),
      KEY \`idx_attendance_admin\` (\`admin_id\`),
      CONSTRAINT \`fk_sa_program\` FOREIGN KEY (\`program_id\`) REFERENCES \`training_programs\` (\`id\`) ON DELETE CASCADE,
      CONSTRAINT \`fk_sa_schedule\` FOREIGN KEY (\`program_schedule_id\`) REFERENCES \`program_schedules\` (\`id\`) ON DELETE CASCADE,
      CONSTRAINT \`fk_sa_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE,
      CONSTRAINT \`fk_sa_admin\` FOREIGN KEY (\`admin_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
  `);

  const [admins] = await db.query(
    `SELECT id FROM \`users\` WHERE role = 'Admin' LIMIT 2`
  );
  if (admins.length === 1) {
    const soleAdminId = admins[0].id;
    await db.query(`UPDATE \`users\` SET registered_by = :adminId WHERE role = 'User' AND registered_by IS NULL`, {
      replacements: { adminId: soleAdminId },
    });
    for (const table of SCOPED_TABLES) {
      await db.query(`UPDATE \`${table}\` SET admin_id = :adminId WHERE admin_id IS NULL`, {
        replacements: { adminId: soleAdminId },
      });
    }
  }
};
