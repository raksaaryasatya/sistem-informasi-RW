import express from "express"
import { PrismaClient } from "../../generated/prisma/client.js";


const kkRoutes = express.Router();
const prisma = new PrismaClient()

/**
 * @swagger
 * /api/v1/kartu-keluarga:
 *   get:
 *     summary: Ambil semua data kartu keluarga
 *     tags: [Kartu Keluarga]
 *     responses:
 *       200:
 *         description: Berhasil mengambil data kartu keluarga
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: integer
 *                       no_kk:
 *                         type: string
 *                       kepalaKeluarga:
 *                         type: string
 *                       alamat:
 *                         type: string
 *       500:
 *         description: Terjadi kesalahan pada server
 */
kkRoutes.get("/kartu-keluarga", async (req, res) => {
    try {
        const kk = await prisma.kartuKeluarga.findMany();

        res.status(200).send({ data: kk });
    } catch (error) {
        console.log(error);
        res.status(500).send({ error: "Terjadi kesalahan pada server." });
    }
});

/**
 * @swagger
 * /api/v1/kartu-keluarga:
 *   post:
 *     summary: Tambah data kartu keluarga baru
 *     tags: [Kartu Keluarga]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - no_kk
 *               - kepalaKeluarga
 *             properties:
 *               no_kk:
 *                 type: string
 *                 example: "3275011234567890"
 *                 description: Nomor Kartu Keluarga
 *               kepalaKeluarga:
 *                 type: string
 *                 example: "Ahmad Sulaiman"
 *                 description: Nama kepala keluarga
 *               alamat:
 *                 type: string
 *                 example: "Jl. Mawar No. 5 RT 01 RW 05"
 *                 description: Alamat keluarga
 *     responses:
 *       200:
 *         description: Data kartu keluarga berhasil ditambahkan
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 redirect:
 *                   type: string
 *       400:
 *         description: No KK dan Nama Kepala Keluarga wajib diisi
 *       500:
 *         description: Terjadi kesalahan pada server
 */
kkRoutes.post("/kartu-keluarga", async (req, res) => {
    try {
        const { no_kk, kepalaKeluarga, alamat } = req.body;
        if (!no_kk || !kepalaKeluarga) {
            return res.status(400).json({ error: "No KK dan Nama Kepala Keluarga wajib diisi" });
        }
        await prisma.kartuKeluarga.create({
            data: {
                no_kk,
                kepalaKeluarga,
                alamat,
            },
        });

        return res.json({
            success: true,
            message: "Data Kartu Keluarga berhasil ditambahkan",
            redirect: "/data-kk"
        });
    } catch (error) {
        res.status(500).json({ error: "Terjadi kesalahan pada server" });
    }
});

/**
 * @swagger
 * /api/v1/kartu-keluarga/{id}:
 *   put:
 *     summary: Update data kartu keluarga
 *     tags: [Kartu Keluarga]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID kartu keluarga
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - no_kk
 *               - kepalaKeluarga
 *             properties:
 *               no_kk:
 *                 type: string
 *                 example: "3275011234567890"
 *               kepalaKeluarga:
 *                 type: string
 *                 example: "Ahmad Sulaiman"
 *               alamat:
 *                 type: string
 *                 example: "Jl. Mawar No. 5 RT 01 RW 05"
 *     responses:
 *       200:
 *         description: Data kartu keluarga berhasil diperbarui
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *       400:
 *         description: No KK dan Nama Kepala Keluarga wajib diisi
 *       404:
 *         description: Data Kartu Keluarga tidak ditemukan
 *       500:
 *         description: Terjadi kesalahan pada server
 */
kkRoutes.put("/kartu-keluarga/:id", async (req, res) => {
    try {
        const { id } = req.params;
        const { no_kk, kepalaKeluarga, alamat } = req.body;

        if (!no_kk || !kepalaKeluarga) {
            return res.status(400).json({ error: "No KK dan Nama Kepala Keluarga wajib diisi" });
        }

        const existingKK = await prisma.kartuKeluarga.findUnique({
            where: { id: parseInt(id) }
        });

        if (!existingKK) {
            return res.status(404).json({ error: "Data Kartu Keluarga tidak ditemukan" });
        }

        const updatedKK = await prisma.kartuKeluarga.update({
            where: { id: parseInt(id) },
            data: {
                no_kk,
                kepalaKeluarga,
                alamat,
            },
        });

        return res.json({
            success: true,
            message: "Data Kartu Keluarga berhasil diperbarui",
            data: updatedKK
        });
    } catch (error) {
        console.error("Update error:", error);
        res.status(500).json({ error: "Terjadi kesalahan pada server" });
    }
});

/**
 * @swagger
 * /api/v1/kartu-keluarga/{id}:
 *   get:
 *     summary: Ambil detail kartu keluarga berdasarkan ID
 *     tags: [Kartu Keluarga]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID kartu keluarga
 *     responses:
 *       200:
 *         description: Berhasil mengambil data kartu keluarga
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                     no_kk:
 *                       type: string
 *                     kepalaKeluarga:
 *                       type: string
 *                     alamat:
 *                       type: string
 *       404:
 *         description: Data Kartu Keluarga tidak ditemukan
 *       500:
 *         description: Terjadi kesalahan pada server
 */
kkRoutes.get("/kartu-keluarga/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const kk = await prisma.kartuKeluarga.findUnique({
            where: { id: parseInt(id) }
        });

        if (!kk) {
            return res.status(404).json({ error: "Data Kartu Keluarga tidak ditemukan" });
        }

        res.status(200).json({ data: kk });
    } catch (error) {
        console.error("Get single KK error:", error);
        res.status(500).json({ error: "Terjadi kesalahan pada server" });
    }
});

/**
 * @swagger
 * /api/v1/kartu-keluarga/{id}:
 *   delete:
 *     summary: Hapus data kartu keluarga
 *     tags: [Kartu Keluarga]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID kartu keluarga
 *     responses:
 *       200:
 *         description: Data kartu keluarga berhasil dihapus
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *       400:
 *         description: Tidak dapat menghapus Kartu Keluarga yang masih memiliki anggota keluarga
 *       404:
 *         description: Data Kartu Keluarga tidak ditemukan
 *       500:
 *         description: Terjadi kesalahan pada server
 */
kkRoutes.delete("/kartu-keluarga/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const existingKK = await prisma.kartuKeluarga.findUnique({
            where: { id: parseInt(id) }
        });

        if (!existingKK) {
            return res.status(404).json({ error: "Data Kartu Keluarga tidak ditemukan" });
        }

        const relatedWarga = await prisma.warga.findMany({
            where: { kkId: parseInt(id) }
        });

        if (relatedWarga.length > 0) {
            return res.status(400).json({
                error: "Tidak dapat menghapus Kartu Keluarga yang masih memiliki anggota keluarga"
            });
        }

        await prisma.kartuKeluarga.delete({
            where: { id: parseInt(id) }
        });

        return res.json({
            success: true,
            message: "Data Kartu Keluarga berhasil dihapus"
        });
    } catch (error) {
        console.error("Delete error:", error);
        res.status(500).json({ error: "Terjadi kesalahan pada server" });
    }
});


export default kkRoutes;