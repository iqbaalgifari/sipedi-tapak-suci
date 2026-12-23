-- Migrasi 003 Sipedi IPSI (Kompatibel dengan MySQL 8.0 & MariaDB 11.x)
-- Mengembalikan Kategori TGR (Tunggal, Ganda, Regu) khusus di dalam Golongan Umur kelas Seni.
-- Kelas Tanding tetap memakai Kelas Berat Badan (weight_classes), sedangkan Seni memakai Kategori TGR (seni_categories).

CREATE TABLE IF NOT EXISTS `seni_categories` (
  `id`            CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `class_id`      CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `age_group_id`  CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `category_name` ENUM('Tunggal','Ganda','Regu') NOT NULL,
  `createdAt`     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt`     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_age_group_seni_category` (`age_group_id`, `category_name`),
  KEY `idx_sc_class` (`class_id`),
  CONSTRAINT `fk_sc_class`     FOREIGN KEY (`class_id`)     REFERENCES `classes` (`id`)    ON DELETE CASCADE,
  CONSTRAINT `fk_sc_age_group` FOREIGN KEY (`age_group_id`) REFERENCES `age_groups` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Bersihkan weight_class_id jika sempat terpasang pada kelas Seni
UPDATE `class_members` cm
INNER JOIN `classes` c ON c.`id` = cm.`class_id`
SET cm.`weight_class_id` = NULL
WHERE c.`class_type` = 'Seni';

UPDATE `training_programs` tp
INNER JOIN `classes` c ON c.`id` = tp.`class_id`
SET tp.`weight_class_id` = NULL
WHERE c.`class_type` = 'Seni';

DELETE wc FROM `weight_classes` wc
INNER JOIN `classes` c ON c.`id` = wc.`class_id`
WHERE c.`class_type` = 'Seni';

-- Tambahkan kolom seni_category_id pada class_members dan training_programs
ALTER TABLE `class_members`
  ADD COLUMN `seni_category_id` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL AFTER `weight_class_id`,
  ADD KEY `idx_cm_seni_category` (`seni_category_id`),
  ADD CONSTRAINT `fk_cm_seni_category` FOREIGN KEY (`seni_category_id`) REFERENCES `seni_categories` (`id`) ON DELETE SET NULL;

ALTER TABLE `training_programs`
  ADD COLUMN `seni_category_id` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL AFTER `weight_class_id`,
  ADD KEY `idx_tp_seni_category` (`seni_category_id`),
  ADD CONSTRAINT `fk_tp_seni_category` FOREIGN KEY (`seni_category_id`) REFERENCES `seni_categories` (`id`) ON DELETE SET NULL;
