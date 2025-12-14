import { PrismaClient } from "../../generated/prisma/client.js";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

async function main() {

    // 1️⃣ USER
    const hashedPasswordAdmin = await bcrypt.hash("admin123", 10);
    const hashedPassword = await bcrypt.hash("12345", 10);

    await prisma.user.createMany({
        data: [
            {
                username: "admin.01",
                password: hashedPasswordAdmin,
                email: "admin@rw.id",
                full_name: "Admin",
                phone_number: "081234567890",
                role: "ADMIN",
                status: "active",
            },
            {
                username: "rw.001",
                password: hashedPassword,
                email: "rw01@rw.id",
                full_name: "Ketua RW",
                phone_number: "081298765432",
                role: "RW",
                status: "active",
            },
            {
                username: "rt.001",
                password: hashedPassword,
                email: "rt01@rw.id",
                full_name: "Ketua RT 01",
                phone_number: "081298765432",
                role: "RT",
                status: "active",
            },
        ],
        skipDuplicates: true,
    });

    const dataRt = await prisma.user.findUnique({ where: { username: "rt.001" }, select: { id: true, full_name: true } });
    const kk1 = await prisma.kartuKeluarga.create({
        data: {
            no_kk: "3275011234567890",
            kepalaKeluarga: "Ahmad Sulaiman",
            alamat: "Jl. Mawar No. 5 RT 01 RW 05",
            rtId: dataRt.id
        },
    });

    const kk2 = await prisma.kartuKeluarga.create({
        data: {
            no_kk: "3275010987654321",
            kepalaKeluarga: "Siti Aminah",
            alamat: "Jl. Melati No. 10 RT 02 RW 05",
            rtId: dataRt.id
        },
    });

    await prisma.warga.createMany({
        data: [
            {
                nik: "3275011111110001",
                nama: "Ahmad Sulaiman",
                tempat_lahir: "Bandung",
                tanggal_lahir: new Date("1985-03-21"),
                jenis_kelamin: "LAKI_LAKI",
                agama: "Islam",
                pendidikan: "S1",
                pekerjaan: "Pegawai Negeri",
                status_kawin: "KAWIN",
                alamat: "Jl. Mawar No. 5 RT 01 RW 05",
                no_hp: "081234567891",
                kkId: kk1.id,
                createdBy: dataRt.full_name
            },
            {
                nik: "3275011111110002",
                nama: "Siti Aminah",
                tempat_lahir: "Bandung",
                tanggal_lahir: new Date("1990-06-11"),
                jenis_kelamin: "PEREMPUAN",
                agama: "Islam",
                pendidikan: "SMA",
                pekerjaan: "Ibu Rumah Tangga",
                status_kawin: "KAWIN",
                alamat: "Jl. Melati No. 10 RT 02 RW 05",
                no_hp: "081234567892",
                kkId: kk2.id,
                createdBy: dataRt.full_name
            },
            {
                nik: "3275011111110003",
                nama: "Budi Santoso",
                tempat_lahir: "Bandung",
                tanggal_lahir: new Date("2000-12-01"),
                jenis_kelamin: "LAKI_LAKI",
                agama: "Islam",
                pendidikan: "S1",
                pekerjaan: "Mahasiswa",
                status_kawin: "BELUM_KAWIN",
                alamat: "Jl. Melati No. 10 RT 02 RW 05",
                no_hp: "081234567893",
                kkId: kk2.id,
                createdBy: dataRt.full_name
            },
        ],
        skipDuplicates: true,
    });

    await prisma.user.createMany({
        data: [
            {
                username: "admin.01",
                password: hashedPasswordAdmin,
                email: "admin@rw.id",
                full_name: "Admin",
                phone_number: "081234567890",
                role: "ADMIN",
                status: "active",
            },
            {
                username: "rw.001",
                password: hashedPassword,
                email: "rw01@rw.id",
                full_name: "Ketua RW",
                phone_number: "081298765432",
                role: "RW",
                status: "active",
            },
            {
                username: "rt.001",
                password: hashedPassword,
                email: "rt01@rw.id",
                full_name: "Ketua RT 01",
                phone_number: "081298765432",
                role: "RT",
                status: "active",
            },
        ],
        skipDuplicates: true,
    });

    // add account warga
    const dataWarga = await prisma.warga.findMany()
    for (const warga of dataWarga) {
        const { nama, tanggal_lahir, no_hp } = warga

        const baseUsername = nama.toLowerCase().replace(/\s+/g, '.')
        let username = baseUsername
        let counter = 1

        while (await prisma.user.findUnique({ where: { username } })) {
            username = `${baseUsername}${counter}`
            counter++
        }

        const birthDate = new Date(tanggal_lahir)
        const rawPassword = birthDate.toISOString().slice(0, 10).replace(/-/g, '')
        const hashedPassword = await bcrypt.hash(rawPassword, 10)

        await prisma.user.create({
            data: {
                username,
                password: hashedPassword,
                full_name: nama,
                phone_number: no_hp,
                role: "WARGA",
                status: "active",
            }
        })
    }

    await prisma.jenisSurat.createMany({
        data: [
            {
                nama_surat: "Surat Keterangan Domisili",
                deskripsi: "Surat keterangan domisili untuk keperluan administrasi",
                template_file: "domisili.ejs"
            },
            {
                nama_surat: "Surat Pengantar SKCK",
                deskripsi: "Surat pengantar untuk pembuatan SKCK (Surat Keterangan Catatan Kepolisian)",
                template_file: "skck.ejs"
            },
            {
                nama_surat: "Surat Keterangan Tidak Mampu",
                deskripsi: "Surat keterangan tidak mampu untuk keperluan bantuan sosial atau administrasi",
                template_file: "tidak-mampu.ejs"
            },
            {
                nama_surat: "Surat Pengantar Nikah",
                deskripsi: "Surat pengantar untuk keperluan pernikahan",
                template_file: "nikah.ejs"
            }
        ],
        skipDuplicates: true,
    });

    console.log("✅ Seeding selesai!");
}

main()
    .then(async () => {
        await prisma.$disconnect();
    })
    .catch(async (e) => {
        console.error(e);
        await prisma.$disconnect();
        process.exit(1);
    });
