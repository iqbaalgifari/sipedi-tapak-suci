-- Migrasi 006 Sipedi IPSI (Kompatibel dengan MySQL 8.0 & MariaDB 11.x)
-- Menyimpan preferensi tema warna per akun pelatih/admin di panel admin.

CREATE TABLE IF NOT EXISTS `admin_theme_preferences` (
  `id`        CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `user_id`   CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `theme`     JSON NOT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_admin_theme_user` (`user_id`),
  CONSTRAINT `fk_admin_theme_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
