-- Migrasi 009 Sipedi Tapak Suci (Kompatibel dengan MySQL 8.0 & MariaDB 11.x)
-- Mendukung Jurnal Kepelatihan Umum (is_public = 1) yang bisa diikuti/di-enroll oleh siapa pun,
-- baik dengan kelas maupun tanpa kelas (class_id nullable).

ALTER TABLE `training_programs`
  MODIFY COLUMN `class_id` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL DEFAULT NULL,
  ADD COLUMN `is_public` TINYINT(1) NOT NULL DEFAULT 0 AFTER `seni_category_id`,
  ADD INDEX `idx_training_programs_public_status` (`is_public`, `status`);
