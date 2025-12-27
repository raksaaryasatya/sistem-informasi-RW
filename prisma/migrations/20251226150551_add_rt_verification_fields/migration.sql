-- AlterTable
ALTER TABLE `pengajuansurat` ADD COLUMN `rt_catatan_verifikasi` VARCHAR(191) NULL,
    ADD COLUMN `rt_tanggal_verifikasi` DATETIME(3) NULL,
    ADD COLUMN `rt_verifikator_id` INTEGER NULL;

-- AlterTable
ALTER TABLE `suratterbit` ADD COLUMN `ditandatangani_oleh_rt` VARCHAR(191) NULL,
    ADD COLUMN `jabatan_rt` VARCHAR(191) NULL;

-- AddForeignKey
ALTER TABLE `PengajuanSurat` ADD CONSTRAINT `PengajuanSurat_rt_verifikator_id_fkey` FOREIGN KEY (`rt_verifikator_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
