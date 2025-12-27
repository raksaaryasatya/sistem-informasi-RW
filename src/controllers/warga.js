import express from "express"
import { PrismaClient } from "../../generated/prisma/client.js";
import bcrypt from 'bcrypt';


const dataWargaRoutes = express.Router();
const prisma = new PrismaClient()

/**
 * @swagger
 * /api/v1/data-warga:
 *   get:
 *     summary: Ambil semua data warga
 *     tags: [Warga]
 *     responses:
 *       200:
 *         description: Berhasil mengambil data warga
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *       500:
 *         description: Terjadi kesalahan pada server
 */
dataWargaRoutes.get("/data-warga", async (req, res) => {
    try {
        const userRole = req.session.role;
        const userId = req.session.userId;
        
        let whereCondition = {};
        
        // RT hanya bisa lihat warga dari KK miliknya
        if (userRole === "RT") {
            // Cari semua KK yang rtId = userId
            const kkList = await prisma.kartuKeluarga.findMany({
                where: { rtId: userId },
                select: { id: true }
            });
            const kkIds = kkList.map(kk => kk.id);
            whereCondition.kkId = { in: kkIds };
        }
        // Admin dan RW bisa lihat semua
        
        const wargas = await prisma.warga.findMany({
            where: whereCondition,
            include: {
                kartuKeluarga: true,
            },
            orderBy: {
                createdAt: "desc",
            },
        });

        res.status(200).send({ data: wargas});
    } catch (error) {
        console.error("Get warga error:", error);
        res.status(500).send({ error: "Terjadi kesalahan pada server." });
    }
});

/**
 * @swagger
 * /api/v1/data-warga:
 *   post:
 *     summary: Tambah data warga baru
 *     tags: [Warga]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - nik
 *               - nama
 *               - kkId
 *             properties:
 *               nik:
 *                 type: string
 *                 example: "3275011111110001"
 *               nama:
 *                 type: string
 *                 example: "Ahmad Sulaiman"
 *               tempat_lahir:
 *                 type: string
 *                 example: "Bandung"
 *               tanggal_lahir:
 *                 type: string
 *                 format: date
 *                 example: "1985-03-21"
 *               jenis_kelamin:
 *                 type: string
 *                 enum: [LAKI_LAKI, PEREMPUAN]
 *               agama:
 *                 type: string
 *               pendidikan:
 *                 type: string
 *               pekerjaan:
 *                 type: string
 *               status_kawin:
 *                 type: string
 *                 enum: [BELUM_KAWIN, KAWIN]
 *               alamat:
 *                 type: string
 *               no_hp:
 *                 type: string
 *               kkId:
 *                 type: integer
 *               status_warga:
 *                 type: string
 *                 enum: [AKTIF, PINDAH, MENINGGAL]
 *     responses:
 *       200:
 *         description: Data warga berhasil ditambahkan
 *       400:
 *         description: NIK, Nama, atau Kartu Keluarga tidak valid
 *       500:
 *         description: Terjadi kesalahan pada server
 */
dataWargaRoutes.post("/data-warga", async (req, res) => {
    try {
        const userRole = req.session.role;
        const userId = req.session.userId;
        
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

        // Extract RT dari alamat dan update rtId di KK jika perlu
        let rtIdToAssign = kartuKeluarga.rtId;
        
        if (userRole === "RT") {
            // RT: assign rtId ke userId sendiri
            rtIdToAssign = userId;
        } else if (userRole === "ADMIN" || userRole === "RW") {
            // Admin/RW: extract RT dari alamat dan cari user RT
            const rtMatch = alamat.match(/RT\s*0?(\d{1,2})(?:\s|$)/i);
            if (rtMatch) {
                const rtNumber = rtMatch[1].padStart(2, '0');
                const rtUsername = `rt.${rtNumber}`;
                console.log(`[DEBUG Warga POST] Looking for RT: ${rtUsername}`);
                
                const rtUser = await prisma.user.findUnique({
                    where: { username: rtUsername }
                });
                
                if (rtUser && rtUser.role === "RT") {
                    rtIdToAssign = rtUser.id;
                    console.log(`[DEBUG Warga POST] Assigned rtId: ${rtIdToAssign}`);
                }
            }
        }
        
        // Update rtId di KK jika belum ada atau berbeda
        if (rtIdToAssign && kartuKeluarga.rtId !== rtIdToAssign) {
            await prisma.kartuKeluarga.update({
                where: { id: parseInt(kkId) },
                data: { rtId: rtIdToAssign }
            });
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

/**
 * @swagger
 * /api/v1/data-warga/{id}:
 *   get:
 *     summary: Ambil detail warga berdasarkan ID
 *     tags: [Warga]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID warga
 *     responses:
 *       200:
 *         description: Berhasil mengambil data warga
 *       404:
 *         description: Data Warga tidak ditemukan
 *       500:
 *         description: Terjadi kesalahan pada server
 */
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

/**
 * @swagger
 * /api/v1/data-warga/{id}:
 *   put:
 *     summary: Update data warga
 *     tags: [Warga]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID warga
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - nik
 *               - nama
 *               - kkId
 *             properties:
 *               nik:
 *                 type: string
 *               nama:
 *                 type: string
 *               kkId:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Data warga berhasil diperbarui
 *       400:
 *         description: Data tidak valid
 *       404:
 *         description: Data Warga tidak ditemukan
 *       500:
 *         description: Terjadi kesalahan pada server
 */
dataWargaRoutes.put("/data-warga/:id", async (req, res) => {
    try {
        const userRole = req.session.role;
        const userId = req.session.userId;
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

        // Extract RT dari alamat dan update rtId di KK jika perlu (untuk Admin/RW)
        if (userRole === "ADMIN" || userRole === "RW") {
            const rtMatch = alamat.match(/RT\s*0?(\d{1,2})(?:\s|$)/i);
            if (rtMatch) {
                const rtNumber = rtMatch[1].padStart(2, '0');
                const rtUsername = `rt.${rtNumber}`;
                console.log(`[DEBUG Warga PUT] Looking for RT: ${rtUsername}`);
                
                const rtUser = await prisma.user.findUnique({
                    where: { username: rtUsername }
                });
                
                if (rtUser && rtUser.role === "RT" && kartuKeluarga.rtId !== rtUser.id) {
                    await prisma.kartuKeluarga.update({
                        where: { id: parseInt(kkId) },
                        data: { rtId: rtUser.id }
                    });
                    console.log(`[DEBUG Warga PUT] Updated rtId to: ${rtUser.id}`);
                }
            }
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

/**
 * @swagger
 * /api/v1/data-warga/{id}:
 *   delete:
 *     summary: Hapus data warga
 *     tags: [Warga]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID warga
 *     responses:
 *       200:
 *         description: Data warga berhasil dihapus
 *       404:
 *         description: Data Warga tidak ditemukan
 *       500:
 *         description: Terjadi kesalahan pada server
 */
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