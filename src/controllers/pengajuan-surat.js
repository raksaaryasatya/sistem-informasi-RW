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
            warga = await prisma.warga.findFirst({
                where: { no_hp: user.phone_number },
                include: {
                    kartuKeluarga: true
                }
            });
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
 *     summary: Ambil daftar pengajuan surat yang menunggu verifikasi (untuk RW/Admin)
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
 *         description: Akses ditolak (hanya RW/Admin yang dapat mengakses)
 *       500:
 *         description: Terjadi kesalahan pada server
 */
pengajuanSuratRoutes.get("/verifikasi-pengajuan", async (req, res) => {
    try {
        const userRole = req.session.role;

        if (!["ADMIN", "RW"].includes(userRole)) {
            return res.status(403).json({ error: "Akses ditolak. Hanya RW yang dapat mengakses" });
        }

        const pengajuan = await prisma.pengajuanSurat.findMany({
            where: {
                status: "MENUNGGU"
            },
            include: {
                jenis_surat: true,
                pengaju: {
                    select: {
                        full_name: true,
                        phone_number: true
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
 *     summary: Verifikasi pengajuan surat (setujui/tolak) - untuk RW/Admin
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
 *         description: Akses ditolak (hanya RW/Admin yang dapat melakukan verifikasi)
 *       500:
 *         description: Terjadi kesalahan pada server
 */
pengajuanSuratRoutes.put("/verifikasi/:id", async (req, res) => {
    try {
        const userRole = req.session.role;
        const userId = req.session.userId;
        const { id } = req.params;
        const { action, catatan_verifikasi } = req.body;

        if (!["ADMIN", "RW"].includes(userRole)) {
            return res.status(403).json({ error: "Akses ditolak. Hanya RW yang dapat melakukan verifikasi" });
        }

        if (!["approve", "reject"].includes(action)) {
            return res.status(400).json({ error: "Action harus 'approve' atau 'reject'" });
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
                pengaju: true
            }
        });

        if (action === "approve") {
            await generateLetterPDF(updatedPengajuan, req.session.full_name || "Ketua RW 05");
        }

        const message = action === "approve"
            ? "Pengajuan surat berhasil disetujui"
            : "Pengajuan surat berhasil ditolak";

        return res.json({
            success: true,
            message: message,
            data: updatedPengajuan
        });
    } catch (error) {
        console.error("Verifikasi pengajuan error:", error);
        res.status(500).json({ error: "Terjadi kesalahan pada server" });
    }
});


async function generateLetterPDF(pengajuan, signerName = "Ketua RW 05") {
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
                ditandatangani_oleh: signerName,
                jabatan: "Ketua RW"
            }
        });

        const fileName = `surat-${pengajuan.id}-${Date.now()}.pdf`;
        const filePath = path.join('public', 'uploads', 'surat', fileName);

        const dir = path.dirname(filePath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }

        await generatePDFContent(filePath, pengajuan, warga, letterNumber, pengajuan.jenis_surat.nama_surat, signerName);

        await prisma.suratTerbit.update({
            where: { id: suratTerbit.id },
            data: { file_surat: fileName }
        });

    } catch (error) {
        console.error("Generate PDF error:", error);
        throw error;
    }
}

async function generatePDFContent(filePath, pengajuan, warga, letterNumber, jenisSurat, signerName = "Ketua RW 05") {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({
            size: 'A4',
            margin: 50
        });

        const stream = fs.createWriteStream(filePath);
        doc.pipe(stream);

        doc.fontSize(16).font('Helvetica-Bold').text('KABUPATEN BANDUNG BARAT', { align: 'center' });
        doc.fontSize(14).text('KECAMATAN BATUJAJAR', { align: 'center' });
        doc.fontSize(14).text('DESA SELACAU', { align: 'center' });
        doc.moveDown();
        doc.fontSize(14).text('RW 04', { align: 'center' });
        doc.moveDown(2);

        doc.fontSize(16).text(jenisSurat.toUpperCase(), { align: 'center' });
        doc.fontSize(12).text(`Nomor: ${letterNumber}`, { align: 'center' });
        doc.moveDown(2);

        switch (jenisSurat) {
            case 'Surat Keterangan Domisili':
                generateDomicileLetter(doc, warga);
                break;
            case 'Surat Pengantar SKCK':
                generateSKCKLetter(doc, warga);
                break;
            case 'Surat Keterangan Tidak Mampu':
                generateFinancialHardshipLetter(doc, warga);
                break;
            case 'Surat Pengantar Nikah':
                generateMarriageLetter(doc, warga);
                break;
            default:
                generateDefaultLetter(doc, warga);
        }

        doc.moveDown(2);
        doc.fontSize(12).text('Demikian surat keterangan ini dibuat untuk dapat dipergunakan sebagaimana mestinya.', { align: 'justify' });
        doc.moveDown(3);

        const currentDate = new Date().toLocaleDateString('id-ID');
        doc.text(`Bandung, ${currentDate}`, { align: 'right' });
        doc.moveDown(0.5);

        if (fs.existsSync(SIGNATURE_PATH)) {
            const signatureWidth = 140;
            const xPosition = doc.page.width - doc.page.margins.right - signatureWidth;
            const yPosition = doc.y;
            doc.image(SIGNATURE_PATH, xPosition, yPosition, { width: signatureWidth });
            doc.moveDown(3);
        } else {
            doc.moveDown(3);
        }

        doc.font('Helvetica-Bold').text(signerName, { align: 'right' });
        doc.font('Helvetica').text('Ketua RW 05', { align: 'right' });

        doc.end();

        stream.on('finish', () => resolve());
        stream.on('error', reject);
    });
}

function generateDomicileLetter(doc, warga) {
    doc.fontSize(12).font('Helvetica');
    doc.text('Yang bertanda tangan di bawah ini, Ketua RW 05, Kecamatan Batujajar, Desa Selacau, Kabupaten Bandung Barat dengan ini menerangkan bahwa:', { align: 'justify' });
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
    doc.text('Benar bahwa yang bersangkutan adalah warga yang berdomisili di RW 05, Kecamatan Batujajar, Desa Selacau, Kabupaten Bandung Barat', { align: 'justify' });
}

function generateSKCKLetter(doc, warga) {
    doc.fontSize(12).font('Helvetica');
    doc.text('Yang bertanda tangan di bawah ini, Ketua RW 05, Kecamatan Bandung Kulon, Kelurahan ABC, dengan ini menerangkan bahwa:', { align: 'justify' });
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
    doc.text('Yang bertanda tangan di bawah ini, Ketua RW 05, Kecamatan Bandung Kulon, Kelurahan ABC, dengan ini menerangkan bahwa:', { align: 'justify' });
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
    doc.text('Yang bertanda tangan di bawah ini, Ketua RW 05, Kecamatan Bandung Kulon, Kelurahan ABC, dengan ini menerangkan bahwa:', { align: 'justify' });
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
    doc.text('Yang bertanda tangan di bawah ini, Ketua RW 05, menerangkan bahwa:', { align: 'justify' });
    doc.moveDown();

    doc.text(`Nama: ${warga.nama}`);
    doc.text(`NIK: ${warga.nik}`);
    doc.text(`Alamat: ${warga.alamat || '-'}`);
    doc.moveDown();

    doc.text('Benar bahwa yang bersangkutan adalah warga RW 05.', { align: 'justify' });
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
    return `SK-RW05/${sequence}/${currentMonth}/${currentYear}`;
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
