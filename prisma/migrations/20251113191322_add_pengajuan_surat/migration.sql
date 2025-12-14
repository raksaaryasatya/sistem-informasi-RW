-- CreateTable
CREATE TABLE `JenisSurat` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nama_surat` VARCHAR(191) NOT NULL,
    `deskripsi` VARCHAR(191) NULL,
    `template_file` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PengajuanSurat` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `jenis_surat_id` INTEGER NOT NULL,
    `tanggal_pengajuan` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `lampiran` VARCHAR(191) NULL,
    `keterangan` VARCHAR(191) NULL,
    `status` ENUM('MENUNGGU', 'DISETUJUI', 'DITOLAK') NOT NULL DEFAULT 'MENUNGGU',
    `tanggal_verifikasi` DATETIME(3) NULL,
    `verifikator_id` INTEGER NULL,
    `catatan_verifikasi` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SuratTerbit` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `pengajuan_id` INTEGER NOT NULL,
    `nomor_surat` VARCHAR(191) NOT NULL,
    `tanggal_terbit` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `file_surat` VARCHAR(191) NULL,
    `ditandatangani_oleh` VARCHAR(191) NOT NULL,
    `jabatan` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `SuratTerbit_pengajuan_id_key`(`pengajuan_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `PengajuanSurat` ADD CONSTRAINT `PengajuanSurat_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PengajuanSurat` ADD CONSTRAINT `PengajuanSurat_verifikator_id_fkey` FOREIGN KEY (`verifikator_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PengajuanSurat` ADD CONSTRAINT `PengajuanSurat_jenis_surat_id_fkey` FOREIGN KEY (`jenis_surat_id`) REFERENCES `JenisSurat`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SuratTerbit` ADD CONSTRAINT `SuratTerbit_pengajuan_id_fkey` FOREIGN KEY (`pengajuan_id`) REFERENCES `PengajuanSurat`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
