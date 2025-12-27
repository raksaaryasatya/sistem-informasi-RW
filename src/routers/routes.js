import express from 'express'

const router = express.Router()

function checkNotLoggedIn(req, res, next) {
    if (req.session.user) {
        return res.redirect("/dashboard");
    }
    next();
}

function requireLogin(req, res, next) {
    if (!req.session.user) {
        return res.redirect("/login");
    }
    next()
}

router.get("/", checkNotLoggedIn, (req, res) => {
    res.render("pages/login", {title: 'Login', error: null})
})

router.get("/login", checkNotLoggedIn, (req, res) => {
    res.render("pages/login", {title: 'Login', error: null})
})

router.get("/dashboard", requireLogin, (req, res) => {
    res.render("pages/dashboard", { title: 'Dashboard', error: null, layout: "layouts/main", session: req.session })
})

router.get("/data-warga", requireLogin, (req, res) => {
    res.render("pages/data-warga", { title: 'Data Warga', error: null, layout: "layouts/main", session: req.session })
})

router.get("/add-warga", requireLogin, (req, res) => {
    res.render("pages/add-warga", { title: 'Tambah Warga', error: null, layout: "layouts/main", session: req.session })
})

router.get("/edit-warga/:id", requireLogin, (req, res) => {
    res.render("pages/edit-warga", { title: 'Edit Warga', error: null, layout: "layouts/main", wargaId: req.params.id, session: req.session })
})

router.get("/data-kk", requireLogin, (req, res) => {
    res.render("pages/data-kk", { title: 'Kartu Keluarga (KK)', error: null, layout: "layouts/main", session: req.session })
})

router.get("/data-pengguna", requireLogin, (req, res) => {
    res.render("pages/data-pengguna", { title: 'Manajemen Akun Warga', error: null, layout: "layouts/main", session: req.session })
})

router.get("/logout", (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.log(err);
        }
        res.redirect("/login");
    });
});

router.get("/pengajuan-surat", requireLogin, (req, res) => {
    res.render("pages/pengajuan-surat", { title: 'Pengajuan Surat', error: null, layout: "layouts/main", session: req.session })
});

router.get("/riwayat-surat", requireLogin, (req, res) => {
    res.render("pages/riwayat-surat", { title: 'Riwayat Surat', error: null, layout: "layouts/main", session: req.session })
});

router.get("/verifikasi-surat", requireLogin, (req, res) => {
    if (req.session.role === "ADMIN" || req.session.role === "RW" || req.session.role === "RT") {
        return res.render("pages/verifikasi-surat", { title: 'Verifikasi Surat', error: null, layout: "layouts/main", session: req.session })
    }
    res.redirect("/dashboard");
});


export default router
