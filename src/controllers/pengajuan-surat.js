import express from "express"
import { PrismaClient } from "../../generated/prisma/client.js";
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

const pengajuanSuratRoutes = express.Router();
const prisma = new PrismaClient()
const SIGNATURE_PATH = path.resolve("src", "assets", "signature.png");

/**
 * @swagger
 * /api/v1/jenis-surat:
 *   get:
 *     summary: Ambil semua jenis surat yang tersedia
 *     tags: [Pengajuan Surat]
 *     responses:
 *       200:
 *         description: Berhasil mengambil daftar jenis surat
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
 *                       nama_surat:
 *                         type: string
 *                       deskripsi:
 *                         type: string
 *       500:
 *         description: Terjadi kesalahan pada server
 */
pengajuanSuratRoutes.get("/jenis-surat", async (req, res) => {
    try {
        const jenisSurat = await prisma.jenisSurat.findMany({
            orderBy: {
                nama_surat: "asc",
            },
        });

        res.status(200).send({ data: jenisSurat });
    } catch (error) {
        console.error("Get jenis surat error:", error);
        res.status(500).send({ error: "Terjadi kesalahan pada server." });
    }
});

/**
 * @swagger
 * /api/v1/resident-data:
 *   get:
 *     summary: Ambil data warga yang sedang login
 *     tags: [Pengajuan Surat]
 *     responses:
 *       200:
 *         description: Berhasil mengambil data warga
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: object
 *                   description: Data warga lengkap termasuk kartu keluarga
 *       401:
 *         description: User tidak terautentikasi
 *       404:
 *         description: Data warga tidak ditemukan
 *       500:
 *         description: Terjadi kesalahan pada server
 */
pengajuanSuratRoutes.get("/resident-data", async (req, res) => {
    try {

        const userId = req.session.userId;

        if (!userId) {
            return res.status(401).json({ error: "User tidak terautentikasi" });
        }

        const user = await prisma.user.findUnique({
            where: { id: userId }
        });

        if (!user) {
            return res.status(404).json({ error: "User tidak ditemukan" });
        }

        let warga = null;

        if (user.role === 'WARGA') {
            // Cari warga berdasarkan nama (full_name user = nama warga)
            warga = await prisma.warga.findFirst({
                where: { nama: user.full_name },
                include: {
                    kartuKeluarga: true
                }
            });

            // Fallback: cari berdasarkan no_hp jika tidak ketemu
            if (!warga && user.phone_number) {
                warga = await prisma.warga.findFirst({
                    where: { no_hp: user.phone_number },
                    include: {
                        kartuKeluarga: true
                    }
                });
            }
        }

        if (!warga) {
            return res.status(404).json({ error: "Data warga tidak ditemukan. Pastikan data Anda telah terdaftar." });
        }

        res.status(200).json({ data: warga });
    } catch (error) {
        console.error("Get resident data error:", error);
        res.status(500).json({ error: "Terjadi kesalahan pada server" });
    }
});

/**
 * @swagger
 * /api/v1/pengajuan-surat:
 *   post:
 *     summary: Buat pengajuan surat baru
 *     tags: [Pengajuan Surat]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - jenis_surat_id
 *             properties:
 *               jenis_surat_id:
 *                 type: integer
 *                 example: 1
 *                 description: ID jenis surat yang diajukan
 *               keterangan:
 *                 type: string
 *                 example: "Untuk keperluan administrasi"
 *                 description: Keterangan pengajuan surat
 *     responses:
 *       200:
 *         description: Pengajuan surat berhasil diajukan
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
 *         description: Jenis surat wajib dipilih atau sudah ada pengajuan yang sedang diproses
 *       401:
 *         description: User tidak terautentikasi
 *       500:
 *         description: Terjadi kesalahan pada server
 */
pengajuanSuratRoutes.post("/pengajuan-surat", async (req, res) => {
    try {
        const userId = req.session.userId;

        if (!userId) {
            return res.status(401).json({ error: "User tidak terautentikasi" });
        }

        const {
            jenis_surat_id,
            keterangan
        } = req.body;

        if (!jenis_surat_id) {
            return res.status(400).json({ error: "Jenis surat wajib dipilih" });
        }

        const jenisSurat = await prisma.jenisSurat.findUnique({
            where: { id: parseInt(jenis_surat_id) }
        });

        if (!jenisSurat) {
            return res.status(400).json({ error: "Jenis surat tidak ditemukan" });
        }

        const existingPengajuan = await prisma.pengajuanSurat.findFirst({
            where: {
                user_id: userId,
                jenis_surat_id: parseInt(jenis_surat_id),
                status: "MENUNGGU"
            }
        });

        if (existingPengajuan) {
            return res.status(400).json({ error: "Anda sudah memiliki pengajuan surat yang sedang diproses untuk jenis surat ini" });
        }

        // Create letter application
        const pengajuan = await prisma.pengajuanSurat.create({
            data: {
                user_id: userId,
                jenis_surat_id: parseInt(jenis_surat_id),
                keterangan: keterangan || null,
                status: "MENUNGGU"
            },
            include: {
                jenis_surat: true
            }
        });

        return res.json({
            success: true,
            message: "Pengajuan surat berhasil diajukan",
            data: pengajuan
        });
    } catch (error) {
        console.error("Submit pengajuan error:", error);
        res.status(500).json({ error: "Terjadi kesalahan pada server" });
    }
});

/**
 * @swagger
 * /api/v1/my-pengajuan:
 *   get:
 *     summary: Ambil riwayat pengajuan surat user yang sedang login
 *     tags: [Pengajuan Surat]
 *     responses:
 *       200:
 *         description: Berhasil mengambil riwayat pengajuan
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
 *                       jenis_surat:
 *                         type: object
 *                       status:
 *                         type: string
 *                       tanggal_pengajuan:
 *                         type: string
 *                       surat_terbit:
 *                         type: object
 *       401:
 *         description: User tidak terautentikasi
 *       500:
 *         description: Terjadi kesalahan pada server
 */
pengajuanSuratRoutes.get("/my-pengajuan", async (req, res) => {
    try {
        const userId = req.session.userId;

        if (!userId) {
            return res.status(401).json({ error: "User tidak terautentikasi" });
        }

        const pengajuan = await prisma.pengajuanSurat.findMany({
            where: { user_id: userId },
            include: {
                jenis_surat: true,
                verifikator: {
                    select: {
                        full_name: true
                    }
                },
                surat_terbit: true
            },
            orderBy: {
                tanggal_pengajuan: "desc"
            }
        });

        res.status(200).json({ data: pengajuan });
    } catch (error) {
        console.error("Get my pengajuan error:", error);
        res.status(500).json({ error: "Terjadi kesalahan pada server" });
    }
});

/**
 * @swagger
 * /api/v1/verifikasi-pengajuan:
 *   get:
 *     summary: Ambil daftar pengajuan surat yang menunggu verifikasi (untuk RT/RW/Admin)
 *     tags: [Pengajuan Surat]
 *     responses:
 *       200:
 *         description: Berhasil mengambil daftar pengajuan menunggu verifikasi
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
 *                       jenis_surat:
 *                         type: object
 *                       pengaju:
 *                         type: object
 *                       status:
 *                         type: string
 *                         example: "MENUNGGU"
 *       403:
 *         description: Akses ditolak (hanya RT/RW/Admin yang dapat mengakses)
 *       500:
 *         description: Terjadi kesalahan pada server
 */
pengajuanSuratRoutes.get("/verifikasi-pengajuan", async (req, res) => {
    try {
        const userRole = req.session.role;
        const userId = req.session.userId;

        if (!["ADMIN", "RW", "RT"].includes(userRole)) {
            return res.status(403).json({ error: "Akses ditolak. Hanya RT/RW/Admin yang dapat mengakses" });
        }

        let whereCondition = { status: "MENUNGGU" };
        let userIdsFromRT = null;

        // RT: Hanya lihat pengajuan dari warga RT-nya sendiri
        if (userRole === "RT") {
            whereCondition.rt_verifikator_id = null;
            
            // Cari semua KK yang rtId = userId (RT yang login)
            const kkList = await prisma.kartuKeluarga.findMany({
                where: { rtId: userId },
                select: { id: true }
            });
            const kkIds = kkList.map(kk => kk.id);
            
            // Cari semua warga yang kkId ada di KK tersebut
            const wargaList = await prisma.warga.findMany({
                where: { kkId: { in: kkIds } },
                select: { no_hp: true }
            });
            const phoneNumbers = wargaList.map(w => w.no_hp).filter(p => p);
            
            // Cari semua user yang phone_number sama dengan no_hp warga
            const userList = await prisma.user.findMany({
                where: { phone_number: { in: phoneNumbers } },
                select: { id: true }
            });
            userIdsFromRT = userList.map(u => u.id);
            
            // Filter pengajuan berdasarkan user_id warga RT tersebut
            whereCondition.user_id = { in: userIdsFromRT };
        }
        // RW: Lihat pengajuan yang sudah diverifikasi RT (rt_verifikator_id sudah ada)
        else if (userRole === "RW") {
            whereCondition.rt_verifikator_id = { not: null };
        }
        // ADMIN: Lihat semua pengajuan yang MENUNGGU (tanpa filter)

        const pengajuan = await prisma.pengajuanSurat.findMany({
            where: whereCondition,
            include: {
                jenis_surat: true,
                pengaju: {
                    select: {
                        full_name: true,
                        phone_number: true
                    }
                },
                rt_verifikator: {
                    select: {
                        full_name: true,
                        role: true
                    }
                },
                verifikator: {
                    select: {
                        full_name: true,
                        role: true
                    }
                }
            },
            orderBy: {
                tanggal_pengajuan: "asc"
            }
        });

        res.status(200).json({ data: pengajuan });
    } catch (error) {
        console.error("Get verifikasi pengajuan error:", error);
        res.status(500).json({ error: "Terjadi kesalahan pada server" });
    }
});

/**
 * @swagger
 * /api/v1/verifikasi/{id}:
 *   put:
 *     summary: Verifikasi pengajuan surat (setujui/tolak) - untuk RT/RW/Admin
 *     tags: [Pengajuan Surat]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID pengajuan surat
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - action
 *             properties:
 *               action:
 *                 type: string
 *                 enum: [approve, reject]
 *                 example: "approve"
 *                 description: approve untuk menyetujui, reject untuk menolak
 *               catatan_verifikasi:
 *                 type: string
 *                 example: "Pengajuan disetujui"
 *                 description: Catatan verifikasi (opsional)
 *     responses:
 *       200:
 *         description: Verifikasi berhasil dilakukan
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
 *         description: Action harus 'approve' atau 'reject'
 *       403:
 *         description: Akses ditolak (hanya RT/RW/Admin yang dapat melakukan verifikasi)
 *       500:
 *         description: Terjadi kesalahan pada server
 */
pengajuanSuratRoutes.put("/verifikasi/:id", async (req, res) => {
    try {
        const userRole = req.session.role;
        const userId = req.session.userId;
        const { id } = req.params;
        const { action, catatan_verifikasi } = req.body;

        if (!["ADMIN", "RW", "RT"].includes(userRole)) {
            return res.status(403).json({ error: "Akses ditolak. Hanya RT/RW/Admin yang dapat melakukan verifikasi" });
        }

        if (!["approve", "reject"].includes(action)) {
            return res.status(400).json({ error: "Action harus 'approve' atau 'reject'" });
        }

        // Cek pengajuan saat ini
        const currentPengajuan = await prisma.pengajuanSurat.findUnique({
            where: { id: parseInt(id) },
            include: { 
                verifikator: true,
                rt_verifikator: true
            }
        });

        if (!currentPengajuan) {
            return res.status(404).json({ error: "Pengajuan tidak ditemukan" });
        }

        if (currentPengajuan.status !== "MENUNGGU") {
            return res.status(400).json({ error: "Pengajuan sudah diproses sebelumnya" });
        }

        // Logika verifikasi berdasarkan role
        if (userRole === "RT") {
            // RT hanya bisa verifikasi yang belum diverifikasi RT
            if (currentPengajuan.rt_verifikator_id !== null) {
                return res.status(400).json({ error: "Pengajuan sudah diverifikasi oleh RT" });
            }

            // Validasi: RT hanya bisa verifikasi warga dari RT-nya sendiri
            const pengaju = await prisma.user.findUnique({
                where: { id: currentPengajuan.user_id }
            });
            
            if (pengaju && pengaju.phone_number) {
                const warga = await prisma.warga.findFirst({
                    where: { no_hp: pengaju.phone_number },
                    include: { kartuKeluarga: true }
                });
                
                if (warga && warga.kartuKeluarga && warga.kartuKeluarga.rtId !== userId) {
                    return res.status(403).json({ error: "Anda tidak memiliki akses untuk memverifikasi warga ini. Warga bukan dari RT Anda." });
                }
            }

            // RT approve: set rt_verifikator_id, tapi status tetap MENUNGGU (menunggu RW)
            // RT reject: langsung tolak pengajuan
            if (action === "approve") {
                const updatedPengajuan = await prisma.pengajuanSurat.update({
                    where: { id: parseInt(id) },
                    data: {
                        rt_verifikator_id: userId,
                        rt_tanggal_verifikasi: new Date(),
                        rt_catatan_verifikasi: catatan_verifikasi || null
                        // status tetap MENUNGGU
                    },
                    include: {
                        jenis_surat: true,
                        pengaju: true,
                        rt_verifikator: true
                    }
                });

                return res.json({
                    success: true,
                    message: "Pengajuan surat berhasil diverifikasi RT, menunggu verifikasi RW",
                    data: updatedPengajuan
                });
            } else {
                // RT reject: langsung tolak
                const updatedPengajuan = await prisma.pengajuanSurat.update({
                    where: { id: parseInt(id) },
                    data: {
                        status: "DITOLAK",
                        rt_verifikator_id: userId,
                        rt_tanggal_verifikasi: new Date(),
                        rt_catatan_verifikasi: catatan_verifikasi || null
                    },
                    include: {
                        jenis_surat: true,
                        pengaju: true,
                        rt_verifikator: true
                    }
                });

                return res.json({
                    success: true,
                    message: "Pengajuan surat ditolak oleh RT",
                    data: updatedPengajuan
                });
            }
        } else if (userRole === "RW") {
            // RW hanya bisa verifikasi yang sudah diverifikasi RT
            if (currentPengajuan.rt_verifikator_id === null) {
                return res.status(400).json({ error: "Pengajuan belum diverifikasi oleh RT" });
            }

            const status = action === "approve" ? "DISETUJUI" : "DITOLAK";

            const updatedPengajuan = await prisma.pengajuanSurat.update({
                where: { id: parseInt(id) },
                data: {
                    status: status,
                    tanggal_verifikasi: new Date(),
                    verifikator_id: userId,
                    catatan_verifikasi: catatan_verifikasi || null
                },
                include: {
                    jenis_surat: true,
                    pengaju: true,
                    rt_verifikator: true
                }
            });

            if (action === "approve") {
                // Ambil info RT untuk tanda tangan
                const rtUser = await prisma.user.findUnique({
                    where: { id: currentPengajuan.rt_verifikator_id }
                });
                
                // Tentukan jabatan RT berdasarkan username (rt.001 → RT 01, rt.002 → RT 02, dst)
                let rtJabatan = "Ketua RT";
                if (rtUser && rtUser.username) {
                    const rtNumber = rtUser.username.replace("rt.", "").replace(/^0+/, "");
                    rtJabatan = `Ketua RT ${rtNumber.padStart(2, '0')}`;
                }
                
                await generateLetterPDF(
                    updatedPengajuan, 
                    req.session.full_name || "Romi Ahmad",
                    rtUser ? rtUser.full_name : null,
                    rtJabatan
                );
            }

            const message = action === "approve"
                ? "Pengajuan surat berhasil disetujui"
                : "Pengajuan surat berhasil ditolak";

            return res.json({
                success: true,
                message: message,
                data: updatedPengajuan
            });
        } else {
            // ADMIN: Bebas verifikasi kapan saja, langsung final
            const status = action === "approve" ? "DISETUJUI" : "DITOLAK";

            const updatedPengajuan = await prisma.pengajuanSurat.update({
                where: { id: parseInt(id) },
                data: {
                    status: status,
                    tanggal_verifikasi: new Date(),
                    verifikator_id: userId,
                    catatan_verifikasi: catatan_verifikasi || null
                },
                include: {
                    jenis_surat: true,
                    pengaju: true,
                    rt_verifikator: true
                }
            });

            if (action === "approve") {
                // Admin bisa approve tanpa RT, jadi RT info opsional
                let rtSignerName = null;
                let rtJabatan = null;
                
                if (currentPengajuan.rt_verifikator_id) {
                    const rtUser = await prisma.user.findUnique({
                        where: { id: currentPengajuan.rt_verifikator_id }
                    });
                    
                    if (rtUser) {
                        rtSignerName = rtUser.full_name;
                        const rtNumber = rtUser.username.replace("rt.", "").replace(/^0+/, "");
                        rtJabatan = `Ketua RT ${rtNumber.padStart(2, '0')}`;
                    }
                }
                
                await generateLetterPDF(
                    updatedPengajuan, 
                    "Romi Ahmad", // Ketua RW 04
                    rtSignerName,
                    rtJabatan
                );
            }

            const message = action === "approve"
                ? "Pengajuan surat berhasil disetujui oleh Admin"
                : "Pengajuan surat berhasil ditolak oleh Admin";

            return res.json({
                success: true,
                message: message,
                data: updatedPengajuan
            });
        }
    } catch (error) {
        console.error("Verifikasi pengajuan error:", error);
        res.status(500).json({ error: "Terjadi kesalahan pada server" });
    }
});


async function generateLetterPDF(pengajuan, rwSignerName = "Romi Ahmad", rtSignerName = null, rtJabatan = null) {
    try {

        const letterNumber = await generateLetterNumber();
        const user = await prisma.user.findUnique({
            where: { id: pengajuan.user_id }
        });

        const warga = await prisma.warga.findFirst({
            where: { no_hp: user.phone_number },
            include: { kartuKeluarga: true }
        });

        const suratTerbit = await prisma.suratTerbit.create({
            data: {
                pengajuan_id: pengajuan.id,
                nomor_surat: letterNumber,
                ditandatangani_oleh: rwSignerName,
                jabatan: "Ketua RW 04",
                ditandatangani_oleh_rt: rtSignerName,
                jabatan_rt: rtJabatan
            }
        });

        const fileName = `surat-${pengajuan.id}-${Date.now()}.pdf`;
        const filePath = path.join('public', 'uploads', 'surat', fileName);

        const dir = path.dirname(filePath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }

        await generatePDFContent(filePath, pengajuan, warga, letterNumber, pengajuan.jenis_surat.nama_surat, rwSignerName, rtSignerName, rtJabatan);

        await prisma.suratTerbit.update({
            where: { id: suratTerbit.id },
            data: { file_surat: fileName }
        });

    } catch (error) {
        console.error("Generate PDF error:", error);
        throw error;
    }
}

async function generatePDFContent(filePath, pengajuan, warga, letterNumber, jenisSurat, rwSignerName = "Romi Ahmad", rtSignerName = null, rtJabatan = null) {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({
            size: 'A4',
            margin: 50
        });

        const stream = fs.createWriteStream(filePath);
        doc.pipe(stream);

        // ========== HEADER ==========
        // Logo (jika ada)
        const logoPath = path.join('src', 'assets', 'logo.png');
        if (fs.existsSync(logoPath)) {
            doc.image(logoPath, 50, 45, { width: 60 });
        }

        // Header text
        const headerX = fs.existsSync(logoPath) ? 120 : 50;
        doc.fontSize(14).font('Helvetica-Bold').text('PEMERINTAH KABUPATEN BANDUNG BARAT', headerX, 50, { align: 'center' });
        doc.fontSize(12).text('KECAMATAN BATUJAJAR', { align: 'center' });
        doc.fontSize(12).text('DESA SELACAU', { align: 'center' });
        doc.fontSize(11).font('Helvetica').text('RW 04', { align: 'center' });
        
        // Garis pembatas header
        doc.moveDown(0.5);
        const lineY = doc.y;
        doc.moveTo(50, lineY).lineTo(545, lineY).lineWidth(2).stroke();
        doc.moveTo(50, lineY + 2).lineTo(545, lineY + 2).lineWidth(0.5).stroke();
        doc.moveDown(1.5);

        // ========== JUDUL SURAT ==========
        doc.fontSize(14).font('Helvetica-Bold').text('SURAT PENGANTAR', { align: 'center', underline: true });
        doc.fontSize(11).font('Helvetica').text(`NO : ${letterNumber}`, { align: 'center' });
        doc.moveDown(2);

        // ========== ISI SURAT ==========
        doc.fontSize(11).font('Helvetica');
        doc.text('Surat pengantar ini diberikan kepada :', { align: 'left' });
        doc.moveDown(1);

        // Data pemohon dalam format tabel yang rapi
        const labelCol = 70;        // Posisi X untuk label
        const separatorCol = 190;   // Posisi X untuk ":"
        const valueCol = 200;       // Posisi X untuk value
        const rowHeight = 18;       // Tinggi per baris
        
        // Hitung umur
        const birthDate = new Date(warga.tanggal_lahir);
        const today = new Date();
        let umur = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
            umur--;
        }

        const dataRows = [
            ['Nama', warga.nama],
            ['NIK', warga.nik],
            ['Tempat/Tgl Lahir', `${warga.tempat_lahir}, ${birthDate.toLocaleDateString('id-ID')}`],
            ['Umur', `${umur} Tahun`],
            ['Jenis Kelamin', warga.jenis_kelamin === 'LAKI_LAKI' ? 'Laki-laki' : 'Perempuan'],
            ['Agama', warga.agama || '-'],
            ['Pekerjaan', warga.pekerjaan || '-'],
            ['Status Perkawinan', formatStatusKawin(warga.status_kawin)],
            ['Alamat', warga.alamat || '-']
        ];

        let currentY = doc.y;
        dataRows.forEach(([label, value]) => {
            doc.text(label, labelCol, currentY);
            doc.text(':', separatorCol, currentY);
            doc.text(value, valueCol, currentY, { width: 330 });
            currentY += rowHeight;
        });

        doc.y = currentY + 10;

        // Tujuan surat - sejajar dengan data di atas
        const tujuanY = doc.y;
        doc.text('Keperluan mengurus', labelCol, tujuanY);
        doc.text(':', separatorCol, tujuanY);
        doc.font('Helvetica-BoldOblique').text(jenisSurat, valueCol, tujuanY);
        doc.font('Helvetica');
        
        doc.y = tujuanY + rowHeight;
        
        doc.moveDown(1.5);
        doc.text('Demikianlah Surat Pengantar ini diberikan untuk dipergunakan sebagaimana mestinya.', { align: 'justify' });
        doc.moveDown(3);

        // ========== TANDA TANGAN ==========
        const currentDate = new Date();
        const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        const dateStr = `Selacau, ${currentDate.getDate()} ${months[currentDate.getMonth()]} ${currentDate.getFullYear()}`;

        // Layout 2 kolom untuk tanda tangan
        const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
        const colWidth = pageWidth / 2;
        const leftX = doc.page.margins.left;
        const rightX = doc.page.margins.left + colWidth;
        const startY = doc.y;

        // Header kolom
        doc.fontSize(11).font('Helvetica');
        
        if (rtSignerName) {
            // Kolom kiri - Mengetahui RT
            doc.text('Mengetahui,', leftX, startY, { width: colWidth, align: 'center' });
            doc.text(rtJabatan || 'Ketua RT', leftX, startY + 15, { width: colWidth, align: 'center' });
        }

        // Kolom kanan - Ketua RW (dengan tanggal)
        doc.text(dateStr, rightX, startY, { width: colWidth, align: 'center' });
        doc.text('Ketua RW 04', rightX, startY + 15, { width: colWidth, align: 'center' });

        // Gambar tanda tangan
        const signatureImgY = startY + 35;
        const signatureWidth = 80;
        const signatureHeight = 40;
        
        // TTD RT (jika ada)
        if (rtSignerName && rtJabatan) {
            const rtNum = rtJabatan.match(/\d+/)?.[0] || '01';
            const rtSignaturePath = path.join('src', 'assets', `ttd_rt${rtNum.padStart(2, '0')}.png`);
            if (fs.existsSync(rtSignaturePath)) {
                const rtSignX = leftX + (colWidth - signatureWidth) / 2;
                doc.image(rtSignaturePath, rtSignX, signatureImgY, { width: signatureWidth, height: signatureHeight });
            }
        }

        // TTD RW
        const rwSignaturePath = path.join('src', 'assets', 'ttd_rw.png');
        if (fs.existsSync(rwSignaturePath)) {
            const rwSignX = rightX + (colWidth - signatureWidth) / 2;
            doc.image(rwSignaturePath, rwSignX, signatureImgY, { width: signatureWidth, height: signatureHeight });
        }

        // Nama penandatangan (dengan garis bawah)
        const nameY = startY + 85;
        doc.font('Helvetica-Bold');
        
        if (rtSignerName) {
            // Nama RT dengan underline
            doc.text(rtSignerName, leftX, nameY, { width: colWidth, align: 'center', underline: true });
        }

        // Nama RW dengan underline
        doc.text(rwSignerName, rightX, nameY, { width: colWidth, align: 'center', underline: true });

        doc.end();

        stream.on('finish', () => resolve());
        stream.on('error', reject);
    });
}

function formatStatusKawin(status) {
    const statusMap = {
        'BELUM_KAWIN': 'Belum Kawin',
        'KAWIN': 'Kawin',
        'CERAI_HIDUP': 'Cerai Hidup',
        'CERAI_MATI': 'Cerai Mati'
    };
    return statusMap[status] || status;
}

function generateDomicileLetter(doc, warga) {
    doc.fontSize(12).font('Helvetica');
    doc.text('Yang bertanda tangan di bawah ini, Ketua RW 04, Kecamatan Batujajar, Desa Selacau, Kabupaten Bandung Barat dengan ini menerangkan bahwa:', { align: 'justify' });
    doc.moveDown();

    const tableData = [
        ['Nama', ':', warga.nama],
        ['Tempat/Tanggal Lahir', ':', `${warga.tempat_lahir}, ${new Date(warga.tanggal_lahir).toLocaleDateString('id-ID')}`],
        ['Jenis Kelamin', ':', warga.jenis_kelamin === 'LAKI_LAKI' ? 'Laki-laki' : 'Perempuan'],
        ['Agama', ':', warga.agama || '-'],
        ['Pekerjaan', ':', warga.pekerjaan || '-'],
        ['Status Perkawinan', ':', warga.status_kawin === 'KAWIN' ? 'Kawin' : 'Belum Kawin'],
        ['Alamat', ':', warga.alamat || '-'],
        ['No. KK', ':', warga.kartuKeluarga?.no_kk || '-'],
        ['NIK', ':', warga.nik]
    ];

    tableData.forEach(([label, separator, value]) => {
        doc.text(`${label} ${separator} ${value}`);
    });

    doc.moveDown();
    doc.text('Benar bahwa yang bersangkutan adalah warga yang berdomisili di RW 04, Kecamatan Batujajar, Desa Selacau, Kabupaten Bandung Barat', { align: 'justify' });
}

function generateSKCKLetter(doc, warga) {
    doc.fontSize(12).font('Helvetica');
    doc.text('Yang bertanda tangan di bawah ini, Ketua RW 04, Kecamatan Batujajar, Desa Selacau, Kabupaten Bandung Barat dengan ini menerangkan bahwa:', { align: 'justify' });
    doc.moveDown();

    doc.text(`Seorang yang bernama ${warga.nama}, dengan NIK ${warga.nik}, adalah warga yang bertempat tinggal di:`);
    doc.text(warga.alamat || '-');
    doc.moveDown();

    doc.text('Berdasarkan data yang ada di RT/RW setempat, yang bersangkutan berkelakuan baik dan tidak pernah terlibat dalam tindak pidana atau perkara kriminal.', { align: 'justify' });
    doc.moveDown();

    doc.text('Surat pengantar ini dibuat untuk keperluan pembuatan Surat Keterangan Catatan Kepolisian (SKCK).', { align: 'justify' });
}

function generateFinancialHardshipLetter(doc, warga) {
    doc.fontSize(12).font('Helvetica');
    doc.text('Yang bertanda tangan di bawah ini, Ketua RW 04, Kecamatan Batujajar, Desa Selacau, Kabupaten Bandung Barat dengan ini menerangkan bahwa:', { align: 'justify' });
    doc.moveDown();

    doc.text(`Seorang yang bernama ${warga.nama}, dengan NIK ${warga.nik}, adalah warga yang bertempat tinggal di:`);
    doc.text(warga.alamat || '-');
    doc.moveDown();

    doc.text('Berdasarkan data dan pengamatan di lingkungan RT/RW setempat, yang bersangkutan termasuk dalam kategori keluarga tidak mampu/kurang mampu secara ekonomi.', { align: 'justify' });
    doc.moveDown();

    doc.text('Surat keterangan tidak mampu ini dibuat untuk keperluan bantuan sosial atau keperluan administrasi lainnya.', { align: 'justify' });
}

function generateMarriageLetter(doc, warga) {
    doc.fontSize(12).font('Helvetica');
    doc.text('Yang bertanda tangan di bawah ini, Ketua RW 04, Kecamatan Batujajar, Desa Selacau, Kabupaten Bandung Barat dengan ini menerangkan bahwa:', { align: 'justify' });
    doc.moveDown();

    doc.text(`Seorang yang bernama ${warga.nama}, dengan NIK ${warga.nik}, adalah warga yang bertempat tinggal di:`);
    doc.text(warga.alamat || '-');
    doc.moveDown();

    doc.text('Berdasarkan data administrasi kependudukan di RT/RW setempat, yang bersangkutan belum pernah terlibat dalam perkawinan dan memenuhi syarat untuk melangsungkan perkawinan.', { align: 'justify' });
    doc.moveDown();

    doc.text('Surat pengantar ini dibuat untuk keperluan pengurusan surat nikah di Kantor Urusan Agama (KUA) atau instansi terkait.', { align: 'justify' });
}

function generateDefaultLetter(doc, warga) {
    doc.fontSize(12).font('Helvetica');
    doc.text('Yang bertanda tangan di bawah ini, Ketua RW 04, menerangkan bahwa:', { align: 'justify' });
    doc.moveDown();

    doc.text(`Nama: ${warga.nama}`);
    doc.text(`NIK: ${warga.nik}`);
    doc.text(`Alamat: ${warga.alamat || '-'}`);
    doc.moveDown();

    doc.text('Benar bahwa yang bersangkutan adalah warga RW 04.', { align: 'justify' });
}

async function generateLetterNumber() {
    const currentYear = new Date().getFullYear();
    const currentMonth = String(new Date().getMonth() + 1).padStart(2, '0');

    const count = await prisma.suratTerbit.count({
        where: {
            tanggal_terbit: {
                gte: new Date(currentYear, new Date().getMonth(), 1),
                lt: new Date(currentYear, new Date().getMonth() + 1, 1)
            }
        }
    });

    const sequence = String(count + 1).padStart(3, '0');
    return `SK-RW04/${sequence}/${currentMonth}/${currentYear}`;
}

/**
 * @swagger
 * /api/v1/download-surat/{id}:
 *   get:
 *     summary: Download surat PDF yang sudah disetujui
 *     tags: [Pengajuan Surat]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID pengajuan surat
 *     responses:
 *       200:
 *         description: File PDF surat berhasil diunduh
 *         content:
 *           application/pdf:
 *             schema:
 *               type: string
 *               format: binary
 *       401:
 *         description: User tidak terautentikasi
 *       404:
 *         description: Surat tidak ditemukan atau belum disetujui
 *       500:
 *         description: Terjadi kesalahan pada server
 */
pengajuanSuratRoutes.get("/download-surat/:id", async (req, res) => {
    try {
        const userId = req.session.userId;
        const { id } = req.params;

        const suratTerbit = await prisma.suratTerbit.findFirst({
            where: {
                pengajuan_id: parseInt(id),
                pengajuan: {
                    user_id: userId,
                    status: "DISETUJUI"
                }
            }
        });

        if (!suratTerbit || !suratTerbit.file_surat) {
            return res.status(404).json({ error: "Surat tidak ditemukan" });
        }

        const filePath = path.join('public', 'uploads', 'surat', suratTerbit.file_surat);

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: "File surat tidak ditemukan" });
        }

        res.download(filePath, suratTerbit.file_surat);
    } catch (error) {
        console.error("Download surat error:", error);
        res.status(500).json({ error: "Terjadi kesalahan pada server" });
    }
});

export default pengajuanSuratRoutes;
