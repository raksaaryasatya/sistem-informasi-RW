import express from "express"
import { PrismaClient } from "../../generated/prisma/client.js";
import bcrypt from 'bcrypt'


const userRoutes = express.Router();
const prisma = new PrismaClient()

/**
 * @swagger
 * /api/v1/auth-login:
 *   post:
 *     summary: Login user ke sistem
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - username
 *               - password
 *             properties:
 *               username:
 *                 type: string
 *                 example: "admin.01"
 *               password:
 *                 type: string
 *                 example: "admin123"
 *     responses:
 *       200:
 *         description: Login berhasil
 *       400:
 *         description: Username atau password salah
 */
userRoutes.post("/auth-login", async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ success: false, message: "Username dan password wajib diisi." });
    }

    const user = await prisma.user.findFirst({ where: { username } });

    if (!user) {
        return res.status(400).json({ success: false, message: "Username tidak ditemukan." });
    }

    // Check if user account is active
    if (user.status !== "active") {
        return res.status(400).json({
            success: false,
            message: "Akun Anda telah dinonaktifkan. Silakan hubungi administrator."
        });
    }

    if (username === user.username && await bcrypt.compare(password, user.password)){
        req.session.user = username;
        req.session.userId = user.id;
        req.session.full_name = user.full_name;
        req.session.role = user.role;
        req.session.cookie.maxAge = 600000;
        return res.json({
            session: req.session,
            success: true,
            message: "Login berhasil!",
            redirect: user.role == "WARGA" ? "/pengajuan-surat" : "/dashboard"
        });
    } else {
        return res.status(400).json({
            success: false,
            message: "Username atau password salah."
        });
    }
});

/**
 * @swagger
 * /api/v1/users:
 *   get:
 *     summary: Ambil semua data user (kecuali ADMIN)
 *     tags: [Users]
 *     responses:
 *       200:
 *         description: Berhasil mengambil data user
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
 *                       username:
 *                         type: string
 *                       email:
 *                         type: string
 *                       full_name:
 *                         type: string
 *                       role:
 *                         type: string
 *                       status:
 *                         type: string
 *       500:
 *         description: Terjadi kesalahan pada server
 */
userRoutes.get("/users", async (req, res) => {
    try {
        const users = await prisma.user.findMany({
            where: {
                role: {
                    not: "ADMIN"
                }
            },
            orderBy: {
                created_at: "desc",
            },
            select: {
                id: true,
                username: true,
                email: true,
                full_name: true,
                phone_number: true,
                role: true,
                status: true,
                created_at: true,
            }
        });

        res.status(200).send({ data: users });
    } catch (error) {
        console.error("Get users error:", error);
        res.status(500).send({ error: "Terjadi kesalahan pada server." });
    }
});

/**
 * @swagger
 * /api/v1/users/{id}:
 *   get:
 *     summary: Ambil detail user berdasarkan ID
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID user
 *     responses:
 *       200:
 *         description: Berhasil mengambil data user
 *       404:
 *         description: Data pengguna tidak ditemukan
 *       500:
 *         description: Terjadi kesalahan pada server
 */
userRoutes.get("/users/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const user = await prisma.user.findUnique({
            where: { id: parseInt(id) },
            select: {
                id: true,
                username: true,
                email: true,
                full_name: true,
                phone_number: true,
                role: true,
                status: true,
                created_at: true,
            }
        });

        if (!user) {
            return res.status(404).json({ error: "Data pengguna tidak ditemukan" });
        }

        res.status(200).json({ data: user });
    } catch (error) {
        console.error("Get single user error:", error);
        res.status(500).json({ error: "Terjadi kesalahan pada server" });
    }
});

/**
 * @swagger
 * /api/v1/users/{id}/status:
 *   put:
 *     summary: Update status user (active/inactive)
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID user
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [active, inactive]
 *                 example: "active"
 *     responses:
 *       200:
 *         description: Status user berhasil diupdate
 *       400:
 *         description: Status tidak valid atau tidak dapat menonaktifkan admin
 *       404:
 *         description: Data pengguna tidak ditemukan
 *       500:
 *         description: Terjadi kesalahan pada server
 */
userRoutes.put("/users/:id/status", async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        // Validate status
        if (!status || !["active", "inactive"].includes(status)) {
            return res.status(400).json({ error: "Status harus 'active' atau 'inactive'" });
        }

        // Check if user exists
        const existingUser = await prisma.user.findUnique({
            where: { id: parseInt(id) }
        });

        if (!existingUser) {
            return res.status(404).json({ error: "Data pengguna tidak ditemukan" });
        }

        // Prevent disabling admin accounts for security
        if (existingUser.role === "ADMIN" && status === "inactive") {
            return res.status(400).json({ error: "Tidak dapat menonaktifkan akun administrator" });
        }

        const updatedUser = await prisma.user.update({
            where: { id: parseInt(id) },
            data: {
                status: status
            },
            select: {
                id: true,
                username: true,
                status: true,
                role: true
            }
        });

        const action = status === "active" ? "diaktifkan" : "dinonaktifkan";
        return res.json({
            success: true,
            message: `Pengguna ${updatedUser.username} berhasil ${action}`,
            data: updatedUser
        });
    } catch (error) {
        console.error("Update user status error:", error);
        res.status(500).json({ error: "Terjadi kesalahan pada server" });
    }
});


export default userRoutes;