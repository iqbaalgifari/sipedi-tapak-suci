-- Migrasi 002 Sipedi IPSI (Kompatibel dengan MySQL 8.0 & MariaDB 11.x)
-- Perubahan:
--   1. Enum classes.class_type: Tarung -> Tanding
--   2. Tabel class_categories -> age_groups (Golongan Umur: Pra Usia Dini, Usia Dini, Pra Remaja, Remaja, Dewasa, Master)
--   3. Tabel baru weight_classes (Kelas Berat Badan di dalam Golongan Umur)
--   4. Kolom age_group_id & weight_class_id pada class_members dan training_programs

-- 1. Ubah enum Tarung -> Tanding pada tabel classes
ALTER TABLE `classes`
  MODIFY COLUMN `class_type` ENUM('Tarung','Tanding','Seni') NOT NULL;

UPDATE `classes` SET `class_type` = 'Tanding' WHERE `class_type` = 'Tarung';
UPDATE `classes` SET `class_name` = REPLACE(`class_name`, 'Tarung', 'Tanding') WHERE `class_name` LIKE '%Tarung%';

ALTER TABLE `classes`
  MODIFY COLUMN `class_type` ENUM('Tanding','Seni') NOT NULL;

-- 2. Lepas FK yang mengarah ke class_categories
ALTER TABLE `class_members` DROP FOREIGN KEY `fk_cm_category`;
ALTER TABLE `training_programs` DROP FOREIGN KEY `fk_tp_category`;

-- 3. Bersihkan opsi lama (Tunggal/Ganda/Regu) dan ubah class_categories -> age_groups
DELETE FROM `class_members`
WHERE `category_id` IN (
  SELECT `id` FROM `class_categories` WHERE `category_name` IN ('Tunggal','Ganda','Regu')
);

UPDATE `training_programs`
SET `category_id` = NULL
WHERE `category_id` IN (
  SELECT `id` FROM `class_categories` WHERE `category_name` IN ('Tunggal','Ganda','Regu')
);

DELETE FROM `class_categories` WHERE `category_name` IN ('Tunggal','Ganda','Regu');

RENAME TABLE `class_categories` TO `age_groups`;

ALTER TABLE `age_groups` DROP FOREIGN KEY `fk_cc_class`;

ALTER TABLE `age_groups`
  DROP INDEX `uq_class_category`,
  CHANGE COLUMN `category_name`     `age_group_name`     ENUM('Pra Usia Dini','Usia Dini','Pra Remaja','Remaja','Dewasa','Master') NOT NULL,
  CHANGE COLUMN `category_image`    `age_group_image`    VARCHAR(255) NULL,
  CHANGE COLUMN `category_image_id` `age_group_image_id` VARCHAR(255) NULL,
  ADD UNIQUE KEY `uq_class_age_group` (`class_id`, `age_group_name`),
  ADD CONSTRAINT `fk_ag_class` FOREIGN KEY (`class_id`) REFERENCES `classes` (`id`) ON DELETE CASCADE;

-- 4. Buat tabel baru weight_classes (Kelas Berat Badan di dalam Golongan Umur)
CREATE TABLE IF NOT EXISTS `weight_classes` (
  `id`                CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `class_id`          CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `age_group_id`      CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `weight_class_name` VARCHAR(100) NOT NULL,
  `min_weight_kg`     DECIMAL(5,2) NOT NULL,
  `max_weight_kg`     DECIMAL(5,2) NOT NULL,
  `createdAt`         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt`         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_age_group_weight_class` (`age_group_id`, `weight_class_name`),
  KEY `idx_wc_class` (`class_id`),
  CONSTRAINT `fk_wc_class`     FOREIGN KEY (`class_id`)     REFERENCES `classes` (`id`)    ON DELETE CASCADE,
  CONSTRAINT `fk_wc_age_group` FOREIGN KEY (`age_group_id`) REFERENCES `age_groups` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chk_wc_range`    CHECK (`max_weight_kg` >= `min_weight_kg` AND `min_weight_kg` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 5. Update class_members & training_programs memakai age_group_id + weight_class_id
ALTER TABLE `class_members`
  DROP INDEX `idx_cm_category`,
  CHANGE COLUMN `category_id` `age_group_id` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  ADD COLUMN `weight_class_id` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL AFTER `age_group_id`,
  ADD KEY `idx_cm_age_group` (`age_group_id`),
  ADD KEY `idx_cm_weight_class` (`weight_class_id`),
  ADD CONSTRAINT `fk_cm_age_group`    FOREIGN KEY (`age_group_id`)    REFERENCES `age_groups` (`id`)     ON DELETE CASCADE,
  ADD CONSTRAINT `fk_cm_weight_class` FOREIGN KEY (`weight_class_id`) REFERENCES `weight_classes` (`id`) ON DELETE SET NULL;

ALTER TABLE `training_programs`
  DROP INDEX `fk_tp_category`,
  CHANGE COLUMN `category_id` `age_group_id` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL,
  ADD COLUMN `weight_class_id` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL AFTER `age_group_id`,
  ADD KEY `idx_tp_age_group` (`age_group_id`),
  ADD KEY `idx_tp_weight_class` (`weight_class_id`),
  ADD CONSTRAINT `fk_tp_age_group`    FOREIGN KEY (`age_group_id`)    REFERENCES `age_groups` (`id`)     ON DELETE SET NULL,
  ADD CONSTRAINT `fk_tp_weight_class` FOREIGN KEY (`weight_class_id`) REFERENCES `weight_classes` (`id`) ON DELETE SET NULL;
