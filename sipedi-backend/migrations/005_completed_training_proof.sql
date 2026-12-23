-- Migrasi 005 Sipedi IPSI (Kompatibel dengan MySQL 8.0 & MariaDB 11.x)
-- Menambahkan kolom bukti latihan opsional (foto dan/atau video di Cloudinary folder /bukti-absensi) pada tabel user_completed_training.

ALTER TABLE `user_completed_training`
  ADD COLUMN `proof_image_url` VARCHAR(512) NULL DEFAULT NULL AFTER `duration_seconds`,
  ADD COLUMN `proof_image_id`  VARCHAR(255) NULL DEFAULT NULL AFTER `proof_image_url`,
  ADD COLUMN `proof_video_url` VARCHAR(512) NULL DEFAULT NULL AFTER `proof_image_id`,
  ADD COLUMN `proof_video_id`  VARCHAR(255) NULL DEFAULT NULL AFTER `proof_video_url`;
