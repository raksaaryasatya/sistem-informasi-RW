import express from "express"
import { PrismaClient } from "../../generated/prisma/client.js";


const kkRoutes = express.Router();
const prisma = new PrismaClient()

kkRoutes.get("/kartu-keluarga", async (req, res) => {
    try {
        const kk = await prisma.kartuKeluarga.findMany();

        res.status(200).send({ data: kk });
    } catch (error) {
        console.log(error);
        res.status(500).send({ error: "Terjadi kesalahan pada server." });
    }
});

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