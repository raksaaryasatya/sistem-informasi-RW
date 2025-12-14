/*
  Warnings:

  - You are about to alter the column `role` on the `users` table. The data in that column could be lost. The data in that column will be cast from `VarChar(191)` to `Enum(EnumId(0))`.

*/
-- AlterTable
ALTER TABLE `users` MODIFY `role` ENUM('ADMIN', 'RW', 'RT', 'WARGA') NOT NULL DEFAULT 'WARGA';

-- AlterTable
ALTER TABLE `warga` ADD COLUMN `createdBy` VARCHAR(50) NULL,
    ADD COLUMN `updatedBy` VARCHAR(50) NULL;
