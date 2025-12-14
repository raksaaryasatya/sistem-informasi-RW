
import dataWargaRoutes from "../../controllers/warga.js"
import kkRoutes from "../../controllers/kartu-keluarga.js"
import userRoutes from "../../controllers/users.js"
import pengajuanSuratRoutes from "../../controllers/pengajuan-surat.js"
import dashboardRoutes from "../../controllers/dashboard.js"

const _routes = [
    ['/api/v1', userRoutes],
    ['/api/v1', dataWargaRoutes],
    ['/api/v1', kkRoutes],
    ['/api/v1', pengajuanSuratRoutes],
    ['/api/v1', dashboardRoutes],
]

export const apis = (app) => {
    _routes.forEach((route) => {
        const [url, router] = route
        app.use(url, router)
    })
}