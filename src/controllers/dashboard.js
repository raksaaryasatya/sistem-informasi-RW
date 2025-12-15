import express from "express"
import { PrismaClient } from "../../generated/prisma/client.js";

const dashboardRoutes = express.Router();
const prisma = new PrismaClient();

/**
 * @swagger
 * /api/v1/dashboard-stats:
 *   get:
 *     summary: Ambil statistik dashboard untuk ADMIN, RW, atau RT
 *     tags: [Dashboard]
 *     responses:
 *       200:
 *         description: Berhasil mengambil statistik dashboard
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     totalWarga:
 *                       type: integer
 *                       description: Total jumlah warga
 *                     totalKK:
 *                       type: integer
 *                       description: Total jumlah kartu keluarga
 *                     totalUsers:
 *                       type: integer
 *                       description: Total jumlah user (kecuali ADMIN)
 *                     totalPengajuan:
 *                       type: integer
 *                       description: Total pengajuan surat
 *                     pengajuanByStatus:
 *                       type: object
 *                       description: Pengajuan dikelompokkan berdasarkan status
 *                     pengajuanByJenis:
 *                       type: array
 *                       description: Pengajuan dikelompokkan berdasarkan jenis surat
 *                     latestPengajuan:
 *                       type: array
 *                       description: 5 pengajuan terbaru
 *       403:
 *         description: Akses ditolak (hanya ADMIN, RW, RT yang dapat mengakses)
 *       500:
 *         description: Terjadi kesalahan pada server
 */
dashboardRoutes.get("/dashboard-stats", async (req, res) => {
    try {
        const role = req.session?.role;

        if (!role || !["ADMIN", "RW", "RT"].includes(role)) {
            return res.status(403).json({ success: false, error: "Akses ditolak." });
        }

        const [
            totalWarga,
            totalKK,
            totalUsers,
            totalPengajuan,
            pengajuanByStatusRaw,
            pengajuanByJenisRaw,
            latestPengajuan
        ] = await Promise.all([
            prisma.warga.count(),
            prisma.kartuKeluarga.count(),
            prisma.user.count({
                where: {
                    role: {
                        not: "ADMIN"
                    }
                }
            }),
            prisma.pengajuanSurat.count(),
            prisma.pengajuanSurat.groupBy({
                by: ["status"],
                _count: {
                    _all: true
                }
            }),
            prisma.pengajuanSurat.groupBy({
                by: ["jenis_surat_id"],
                _count: {
                    _all: true
                }
            }),
            prisma.pengajuanSurat.findMany({
                include: {
                    jenis_surat: true,
                    pengaju: {
                        select: {
                            full_name: true
                        }
                    }
                },
                orderBy: {
                    tanggal_pengajuan: "desc"
                },
                take: 5
            })
        ]);

        const pengajuanByStatus = pengajuanByStatusRaw.reduce((acc, item) => {
            acc[item.status] = item._count._all;
            return acc;
        }, {});

        const jenisIds = pengajuanByJenisRaw.map((item) => item.jenis_surat_id);
        let jenisMap = {};

        if (jenisIds.length > 0) {
            const jenisSuratList = await prisma.jenisSurat.findMany({
                where: {
                    id: {
                        in: jenisIds
                    }
                }
            });

            jenisMap = jenisSuratList.reduce((acc, jenis) => {
                acc[jenis.id] = jenis.nama_surat;
                return acc;
            }, {});
        }

        const pengajuanByJenis = pengajuanByJenisRaw.map((item) => ({
            jenis_surat_id: item.jenis_surat_id,
            nama_surat: jenisMap[item.jenis_surat_id] || "Tidak diketahui",
            total: item._count._all
        }));

        const latestPengajuanFormatted = latestPengajuan.map((item) => ({
            id: item.id,
            jenis_surat: item.jenis_surat?.nama_surat || "-",
            status: item.status,
            tanggal_pengajuan: item.tanggal_pengajuan,
            pemohon: item.pengaju?.full_name || "-"
        }));

        return res.json({
            success: true,
            data: {
                totalWarga,
                totalKK,
                totalUsers,
                totalPengajuan,
                pengajuanByStatus,
                pengajuanByJenis,
                latestPengajuan: latestPengajuanFormatted
            }
        });
    } catch (error) {
        console.error("Dashboard stats error:", error);
        return res.status(500).json({ success: false, error: "Terjadi kesalahan pada server." });
    }
});

export default dashboardRoutes;


