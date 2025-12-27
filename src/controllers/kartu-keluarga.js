import express from "express"
import { PrismaClient } from "../../generated/prisma/client.js";
import bcrypt from 'bcrypt';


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
        const userRole = req.session.role;
        const userId = req.session.userId;
        
        let whereCondition = {};
        
        // RT hanya bisa lihat KK miliknya sendiri
        if (userRole === "RT") {
            whereCondition.rtId = userId;
        }
        // Admin dan RW bisa lihat semua
        
        const kk = await prisma.kartuKeluarga.findMany({
            where: whereCondition,
            include: {
                _count: {
                    select: { warga: true }
                }
            }
        });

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
        const userRole = req.session.role;
        const userId = req.session.userId;
        const { 
            no_kk, 
            kepalaKeluarga, 
            alamat,
            // Data kepala keluarga untuk warga
            nik_kepala,
            tanggal_lahir,
            jenis_kelamin,
            no_hp
        } = req.body;
        
        if (!no_kk || !kepalaKeluarga) {
            return res.status(400).json({ error: "No KK dan Nama Kepala Keluarga wajib diisi" });
        }

        if (!nik_kepala || !tanggal_lahir || !jenis_kelamin) {
            return res.status(400).json({ error: "NIK, Tanggal Lahir, dan Jenis Kelamin kepala keluarga wajib diisi" });
        }

        // Cek apakah NIK sudah ada
        const existingWarga = await prisma.warga.findUnique({
            where: { nik: nik_kepala }
        });
        if (existingWarga) {
            return res.status(400).json({ error: "NIK kepala keluarga sudah terdaftar" });
        }
        
        // Tentukan rtId berdasarkan role atau dari alamat
        let assignedRtId = null;
        if (userRole === "RT") {
            // RT: otomatis set ke userId sendiri
            assignedRtId = userId;
        } else if (userRole === "ADMIN" || userRole === "RW") {
            // Extract RT dari alamat - pastikan match RT saja, bukan RW
            const rtMatch = alamat.match(/RT\s*0?(\d{1,2})(?:\s|$)/i);
            if (rtMatch) {
                const rtNumber = rtMatch[1].padStart(2, '0');
                const rtUsername = `rt.${rtNumber}`;
                console.log(`[DEBUG] Looking for RT user with username: ${rtUsername}`);
                
                const rtUser = await prisma.user.findUnique({
                    where: { username: rtUsername }
                });
                
                console.log(`[DEBUG] Found RT user:`, rtUser ? { id: rtUser.id, username: rtUser.username, role: rtUser.role } : null);
                
                if (rtUser && rtUser.role === "RT") {
                    assignedRtId = rtUser.id;
                    console.log(`[DEBUG] Assigned rtId: ${assignedRtId}`);
                }
            }
        }
        
        // Create KK
        const newKK = await prisma.kartuKeluarga.create({
            data: {
                no_kk,
                kepalaKeluarga,
                alamat,
                rtId: assignedRtId
            },
        });

        // Create Warga untuk kepala keluarga
        const newWarga = await prisma.warga.create({
            data: {
                nik: nik_kepala,
                nama: kepalaKeluarga,
                tempat_lahir: "-", // Default, bisa di-edit nanti
                tanggal_lahir: new Date(tanggal_lahir),
                jenis_kelamin: jenis_kelamin,
                agama: "Islam", // Default
                status_kawin: "KAWIN", // Default untuk kepala keluarga
                alamat: alamat,
                no_hp: no_hp || null,
                kkId: newKK.id,
                createdBy: req.session.full_name || "System"
            }
        });

        // Create User account untuk warga
        try {
            const baseUsername = kepalaKeluarga.toLowerCase().replace(/\s+/g, '.');
            let username = baseUsername;
            let counter = 1;

            while (await prisma.user.findUnique({ where: { username } })) {
                username = `${baseUsername}${counter}`;
                counter++;
            }

            // Password dari tanggal lahir (format: YYYYMMDD)
            const birthDate = new Date(tanggal_lahir);
            const password = birthDate.toISOString().slice(0, 10).replace(/-/g, '');
            const hashedPassword = await bcrypt.hash(password, 10);

            await prisma.user.create({
                data: {
                    username,
                    password: hashedPassword,
                    full_name: kepalaKeluarga,
                    phone_number: no_hp || null,
                    role: "WARGA",
                    status: "active"
                }
            });
        } catch (userError) {
            console.error("Error creating user account:", userError);
        }

        return res.json({
            success: true,
            message: "Data Kartu Keluarga dan Warga (Kepala Keluarga) berhasil ditambahkan",
            redirect: "/data-kk"
        });
    } catch (error) {
        console.error("Create KK error:", error);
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