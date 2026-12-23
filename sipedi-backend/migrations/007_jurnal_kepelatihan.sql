-- Migrasi 007 Sipedi IPSI (Kompatibel dengan MySQL 8.0 & MariaDB 11.x)
-- Penegasan konsep Jurnal Kepelatihan:
--   1. Tambah fokus pertemuan (session_focus) & evaluasi/refleksi pelatih (coach_evaluation) pada program_schedules
--   2. Tambah status pemeriksaan pelatih (review_status), umpan balik (coach_feedback), reviewed_by, reviewed_at pada user_completed_training

ALTER TABLE `program_schedules`
  ADD COLUMN `session_focus`    VARCHAR(255) NULL DEFAULT NULL AFTER `notes`,
  ADD COLUMN `coach_evaluation` TEXT         NULL DEFAULT NULL AFTER `session_focus`;

ALTER TABLE `user_completed_training`
  ADD COLUMN `review_status`  ENUM('Pending','Approved','NeedsRevision') NOT NULL DEFAULT 'Pending' AFTER `proof_video_id`,
  ADD COLUMN `coach_feedback` TEXT NULL DEFAULT NULL AFTER `review_status`,
  ADD COLUMN `reviewed_by`    CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL DEFAULT NULL AFTER `coach_feedback`,
  ADD COLUMN `reviewed_at`    DATETIME NULL DEFAULT NULL AFTER `reviewed_by`,
  ADD INDEX `idx_uct_admin_review` (`admin_id`, `review_status`);
