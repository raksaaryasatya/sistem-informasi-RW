import express from "express"
import { PrismaClient } from "../../generated/prisma/client.js";
import bcrypt from 'bcrypt';


const dataWargaRoutes = express.Router();
const prisma = new PrismaClient()

dataWargaRoutes.get("/data-warga", async (req, res) => {
    try {
        const wargas = await prisma.warga.findMany({
            include: {
                kartuKeluarga: true,
            },
            orderBy: {
                createdAt: "desc",
            },
        });

        res.status(200).send({ data: wargas});
    } catch (error) {
        res.status(500).send({ error: "Terjadi kesalahan pada server." });
    }
});

dataWargaRoutes.post("/data-warga", async (req, res) => {
    try {
        const {
            nik,
            nama,
            tempat_lahir,
            tanggal_lahir,
            jenis_kelamin,
            agama,
            pendidikan,
            pekerjaan,
            status_kawin,
            alamat,
            no_hp,
            kkId,
            status_warga
        } = req.body;

        if (!nik || !nama || !kkId) {
            return res.status(400).json({ error: "NIK, Nama, dan Kartu Keluarga wajib diisi" });
        }

        const kartuKeluarga = await prisma.kartuKeluarga.findUnique({
            where: { id: parseInt(kkId) }
        });

        if (!kartuKeluarga) {
            return res.status(400).json({ error: "Kartu Keluarga tidak ditemukan" });
        }

        const newWarga = await prisma.warga.create({
            data: {
                nik,
                nama,
                tempat_lahir,
                tanggal_lahir: new Date(tanggal_lahir),
                jenis_kelamin,
                agama,
                pendidikan,
                pekerjaan,
                status_kawin,
                alamat,
                no_hp,
                kkId: parseInt(kkId),
                status_warga: status_warga || "AKTIF"
            },
            include: {
                kartuKeluarga: true
            }
        });

        // Create user account automatically
        try {
            // Generate username from nama (lowercase, replace spaces with dots)
            const baseUsername = nama.toLowerCase().replace(/\s+/g, '.');
            let username = baseUsername;
            let counter = 1;

            // Check for existing username and add counter if needed
            while (await prisma.user.findUnique({ where: { username } })) {
                username = `${baseUsername}${counter}`;
                counter++;
            }

            // Generate password from tanggal_lahir (format: DDMMYYYY)
            const birthDate = new Date(tanggal_lahir);
            const password = birthDate.toISOString().slice(0, 10).replace(/-/g, '');
            const hashedPassword = await bcrypt.hash(password, 10);

            await prisma.user.create({
                data: {
                    username,
                    password: hashedPassword,
                    full_name: nama,
                    phone_number: no_hp,
                    role: "WARGA",
                    status: "active"
                }
            });

        } catch (userError) {
            console.error("Error creating user account:", userError);
        }

        return res.json({
            success: true,
            message: "Data Warga berhasil ditambahkan",
            redirect: "/data-warga"
        });
    } catch (error) {
        console.error("Create warga error:", error);
        res.status(500).json({ error: "Terjadi kesalahan pada server" });
    }
});

dataWargaRoutes.get("/data-warga/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const warga = await prisma.warga.findUnique({
            where: { id: parseInt(id) },
            include: {
                kartuKeluarga: true
            }
        });

        if (!warga) {
            return res.status(404).json({ error: "Data Warga tidak ditemukan" });
        }

        res.status(200).json({ data: warga });
    } catch (error) {
        console.error("Get single warga error:", error);
        res.status(500).json({ error: "Terjadi kesalahan pada server" });
    }
});

dataWargaRoutes.put("/data-warga/:id", async (req, res) => {
    try {
        const { id } = req.params;
        const {
            nik,
            nama,
            tempat_lahir,
            tanggal_lahir,
            jenis_kelamin,
            agama,
            pendidikan,
            pekerjaan,
            status_kawin,
            alamat,
            no_hp,
            kkId,
            status_warga
        } = req.body;

        if (!nik || !nama || !kkId) {
            return res.status(400).json({ error: "NIK, Nama, dan Kartu Keluarga wajib diisi" });
        }

        // Check if warga exists
        const existingWarga = await prisma.warga.findUnique({
            where: { id: parseInt(id) }
        });

        if (!existingWarga) {
            return res.status(404).json({ error: "Data Warga tidak ditemukan" });
        }

        // Check if KK exists
        const kartuKeluarga = await prisma.kartuKeluarga.findUnique({
            where: { id: parseInt(kkId) }
        });

        if (!kartuKeluarga) {
            return res.status(400).json({ error: "Kartu Keluarga tidak ditemukan" });
        }

        const updatedWarga = await prisma.warga.update({
            where: { id: parseInt(id) },
            data: {
                nik,
                nama,
                tempat_lahir,
                tanggal_lahir: new Date(tanggal_lahir),
                jenis_kelamin,
                agama,
                pendidikan,
                pekerjaan,
                status_kawin,
                alamat,
                no_hp,
                kkId: parseInt(kkId),
                status_warga: status_warga || "AKTIF"
            },
            include: {
                kartuKeluarga: true
            }
        });

        return res.json({
            success: true,
            message: "Data Warga berhasil diperbarui",
            redirect: "/data-warga"
        });
    } catch (error) {
        console.error("Update warga error:", error);
        res.status(500).json({ error: "Terjadi kesalahan pada server" });
    }
});

dataWargaRoutes.delete("/data-warga/:id", async (req, res) => {
    try {
        const { id } = req.params;

        // Check if warga exists
        const existingWarga = await prisma.warga.findUnique({
            where: { id: parseInt(id) }
        });

        if (!existingWarga) {
            return res.status(404).json({ error: "Data Warga tidak ditemukan" });
        }

        await prisma.warga.delete({
            where: { id: parseInt(id) }
        });

        return res.json({
            success: true,
            message: "Data Warga berhasil dihapus"
        });
    } catch (error) {
        console.error("Delete warga error:", error);
        res.status(500).json({ error: "Terjadi kesalahan pada server" });
    }
});


export default dataWargaRoutes;