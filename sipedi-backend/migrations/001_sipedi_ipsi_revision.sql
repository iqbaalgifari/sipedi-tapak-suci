-- Migrasi Revisi Sipedi IPSI (MariaDB / MySQL)
-- Jalankan setelah backup database.

-- 1. Tabel baru: classes
CREATE TABLE IF NOT EXISTS `classes` (
  `id`              CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `class_name`      VARCHAR(255) NOT NULL,
  `class_type`      ENUM('Tarung','Seni') NOT NULL,
  `class_image`     VARCHAR(255) NULL,
  `class_image_id`  VARCHAR(255) NULL,
  `admin_id`        CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `createdAt`       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt`       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_classes_type` (`class_type`),
  CONSTRAINT `fk_classes_admin` FOREIGN KEY (`admin_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 2. Tabel baru: class_categories
CREATE TABLE IF NOT EXISTS `class_categories` (
  `id`                 CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `class_id`           CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `category_name`      ENUM('Pra Usia Dini','Usia Dini','Pra Remaja','Remaja','Dewasa','Master','Tunggal','Ganda','Regu') NOT NULL,
  `category_image`     VARCHAR(255) NULL,
  `category_image_id`  VARCHAR(255) NULL,
  `createdAt`          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt`          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_class_category` (`class_id`, `category_name`),
  CONSTRAINT `fk_cc_class` FOREIGN KEY (`class_id`) REFERENCES `classes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 3. Tabel baru: class_members
CREATE TABLE IF NOT EXISTS `class_members` (
  `id`           CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `class_id`     CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `category_id`  CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `user_id`      CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `assigned_by`  CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `createdAt`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_class_user` (`class_id`, `user_id`),
  KEY `idx_cm_category` (`category_id`),
  KEY `idx_cm_user` (`user_id`),
  CONSTRAINT `fk_cm_class`    FOREIGN KEY (`class_id`)    REFERENCES `classes` (`id`)          ON DELETE CASCADE,
  CONSTRAINT `fk_cm_category` FOREIGN KEY (`category_id`) REFERENCES `class_categories` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_cm_user`     FOREIGN KEY (`user_id`)     REFERENCES `users` (`id`)            ON DELETE CASCADE,
  CONSTRAINT `fk_cm_assigner` FOREIGN KEY (`assigned_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 4. Tabel baru: training_programs
CREATE TABLE IF NOT EXISTS `training_programs` (
  `id`                   CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `program_name`         VARCHAR(255) NOT NULL,
  `program_description`  VARCHAR(255) NULL,
  `period_type`          ENUM('Daily','Weekly','Monthly') NOT NULL,
  `start_date`           DATE NOT NULL,
  `end_date`             DATE NOT NULL,
  `class_id`             CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `category_id`          CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL,
  `status`               ENUM('Draft','Published','Archived') NOT NULL DEFAULT 'Draft',
  `admin_id`             CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `createdAt`            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt`            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_tp_class` (`class_id`),
  KEY `idx_tp_dates` (`start_date`, `end_date`),
  CONSTRAINT `fk_tp_class`    FOREIGN KEY (`class_id`)    REFERENCES `classes` (`id`)          ON DELETE CASCADE,
  CONSTRAINT `fk_tp_category` FOREIGN KEY (`category_id`) REFERENCES `class_categories` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_tp_admin`    FOREIGN KEY (`admin_id`)    REFERENCES `users` (`id`),
  CONSTRAINT `chk_tp_dates`   CHECK (`end_date` >= `start_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 5. Tabel baru: program_schedules
CREATE TABLE IF NOT EXISTS `program_schedules` (
  `id`             CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `program_id`     CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `schedule_date`  DATE NOT NULL,
  `slot`           ENUM('Pagi','Siang','Sore') NOT NULL,
  `start_time`     TIME NOT NULL,
  `end_time`       TIME NOT NULL,
  `training_id`    CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `notes`          VARCHAR(255) NULL,
  `createdAt`      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt`      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_program_day_slot` (`program_id`, `schedule_date`, `slot`),
  KEY `idx_ps_datetime` (`schedule_date`, `start_time`),
  CONSTRAINT `fk_ps_program`  FOREIGN KEY (`program_id`)  REFERENCES `training_programs` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ps_training` FOREIGN KEY (`training_id`) REFERENCES `trainings` (`id`)         ON DELETE RESTRICT,
  CONSTRAINT `chk_ps_not_sunday` CHECK (WEEKDAY(`schedule_date`) <> 6),
  CONSTRAINT `chk_ps_time_range` CHECK (`end_time` > `start_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 6. Tabel baru: program_enrollments
CREATE TABLE IF NOT EXISTS `program_enrollments` (
  `id`           CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `program_id`   CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `user_id`      CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `assigned_by`  CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `status`       ENUM('Active','Completed','Cancelled') NOT NULL DEFAULT 'Active',
  `createdAt`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_program_user` (`program_id`, `user_id`),
  KEY `idx_pe_user` (`user_id`),
  CONSTRAINT `fk_pe_program`  FOREIGN KEY (`program_id`)  REFERENCES `training_programs` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_pe_user`     FOREIGN KEY (`user_id`)     REFERENCES `users` (`id`)             ON DELETE CASCADE,
  CONSTRAINT `fk_pe_assigner` FOREIGN KEY (`assigned_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 7. Perubahan tabel users & emails
ALTER TABLE `users`
  ADD COLUMN `activation_status` ENUM('Active','Inactive') NOT NULL DEFAULT 'Active' AFTER `role`,
  ADD COLUMN `registered_by`     CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL AFTER `activation_status`,
  ADD CONSTRAINT `fk_users_registered_by` FOREIGN KEY (`registered_by`) REFERENCES `users` (`id`) ON DELETE SET NULL;

ALTER TABLE `emails`
  ADD UNIQUE KEY `uq_emails_email` (`email`);

-- 8. Hapus relasi martial_arts & diffculity
ALTER TABLE `trainings` DROP FOREIGN KEY `trainings_ibfk_1`;
ALTER TABLE `trainings` DROP INDEX `martial_art_id`;
ALTER TABLE `trainings` DROP COLUMN `martial_art_id`, DROP COLUMN `diffculity`;

ALTER TABLE `exercises` DROP FOREIGN KEY `exercises_ibfk_2`;
ALTER TABLE `exercises` DROP INDEX `martial_art_id`;
ALTER TABLE `exercises` DROP COLUMN `martial_art_id`;

ALTER TABLE `user_training_list`
  ADD COLUMN `program_id`          CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL AFTER `training_name`,
  ADD COLUMN `program_schedule_id` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL AFTER `program_id`,
  ADD CONSTRAINT `fk_utl_program`  FOREIGN KEY (`program_id`)          REFERENCES `training_programs` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_utl_schedule` FOREIGN KEY (`program_schedule_id`) REFERENCES `program_schedules` (`id`) ON DELETE SET NULL;

ALTER TABLE `user_completed_training`
  DROP COLUMN `martial_art_id`,
  DROP COLUMN `martial_art_name`,
  DROP COLUMN `diffculity`,
  ADD COLUMN `program_id`          CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL AFTER `training_image`,
  ADD COLUMN `program_schedule_id` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL AFTER `program_id`,
  ADD CONSTRAINT `fk_uct_program`  FOREIGN KEY (`program_id`)          REFERENCES `training_programs` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_uct_schedule` FOREIGN KEY (`program_schedule_id`) REFERENCES `program_schedules` (`id`) ON DELETE SET NULL;

ALTER TABLE `user_exercise_progress`
  DROP COLUMN `martial_art_id`;

ALTER TABLE `notifications`
  ADD UNIQUE KEY `uq_notif_user_dedupe` (`user_id`, `dedupe_key`);

DROP TABLE IF EXISTS `martial_arts`;
