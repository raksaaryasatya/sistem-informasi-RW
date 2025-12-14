-- CreateTable
CREATE TABLE `Warga` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nik` VARCHAR(20) NOT NULL,
    `nama` VARCHAR(100) NOT NULL,
    `tempat_lahir` VARCHAR(100) NOT NULL,
    `tanggal_lahir` DATETIME(3) NOT NULL,
    `jenis_kelamin` ENUM('LAKI_LAKI', 'PEREMPUAN') NOT NULL,
    `agama` VARCHAR(50) NULL,
    `pendidikan` VARCHAR(50) NULL,
    `pekerjaan` VARCHAR(100) NULL,
    `status_kawin` ENUM('BELUM_KAWIN', 'KAWIN') NOT NULL,
    `kewarganegaraan` VARCHAR(191) NULL DEFAULT 'WNI',
    `alamat` TEXT NULL,
    `no_hp` VARCHAR(20) NULL,
    `status_warga` ENUM('AKTIF', 'PINDAH', 'MENINGGAL') NOT NULL DEFAULT 'AKTIF',
    `tanggal_masuk` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
    `tanggal_keluar` DATETIME(3) NULL,
    `keterangan` TEXT NULL,
    `kkId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Warga_nik_key`(`nik`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `KartuKeluarga` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `no_kk` VARCHAR(20) NOT NULL,
    `kepalaKeluarga` VARCHAR(100) NOT NULL,
    `alamat` TEXT NULL,
    `rtId` INTEGER NULL,

    UNIQUE INDEX `KartuKeluarga_no_kk_key`(`no_kk`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Warga` ADD CONSTRAINT `Warga_kkId_fkey` FOREIGN KEY (`kkId`) REFERENCES `KartuKeluarga`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
