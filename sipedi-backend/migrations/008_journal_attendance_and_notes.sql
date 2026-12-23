-- Migrasi 008 Sipedi IPSI (Kompatibel dengan MySQL 8.0 & MariaDB 11.x)
-- Fitur pelengkap Jurnal Kepelatihan:
--   1. Tabel absensi sesi tatap muka (session_attendances)
--   2. Kolom catatan/kendala atlet saat selesai latihan (user_completed_training.athlete_notes)

CREATE TABLE IF NOT EXISTS `session_attendances` (
  `id`                  CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `program_id`          CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `program_schedule_id` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `user_id`             CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `admin_id`            CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `status`              ENUM('Hadir','Izin','Sakit','Alfa') NOT NULL DEFAULT 'Hadir',
  `notes`               VARCHAR(255) NULL DEFAULT NULL,
  `marked_at`           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `createdAt`           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt`           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_attendance_schedule_user` (`program_schedule_id`, `user_id`),
  KEY `idx_attendance_program` (`program_id`),
  KEY `idx_attendance_admin` (`admin_id`),
  CONSTRAINT `fk_sa_program`  FOREIGN KEY (`program_id`)          REFERENCES `training_programs` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sa_schedule` FOREIGN KEY (`program_schedule_id`) REFERENCES `program_schedules` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sa_user`     FOREIGN KEY (`user_id`)             REFERENCES `users` (`id`)             ON DELETE CASCADE,
  CONSTRAINT `fk_sa_admin`    FOREIGN KEY (`admin_id`)            REFERENCES `users` (`id`)             ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `user_completed_training`
  ADD COLUMN `athlete_notes` TEXT NULL DEFAULT NULL AFTER `coach_feedback`;
