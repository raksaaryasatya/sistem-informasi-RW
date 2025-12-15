import express from 'express'
import bodyParser from 'body-parser'
import session from 'express-session'
import path from 'path'
import dotenv from 'dotenv'
import router from './src/routers/routes.js'
import { fileURLToPath } from 'url'
import expressEjsLayouts from 'express-ejs-layouts'
import {apis} from "./src/routers/api/apis.js";
import { swaggerSpec, swaggerUi } from './swagger.js'


dotenv.config({
    override: true
});

const APP_MODE = process.env.NODE_ENV == 'production'

const app = express();


const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'src', 'views'))
app.use(expressEjsLayouts)
app.set("layout", path.join(__dirname, "src", "views", "layouts", "default"));

app.use(express.static(path.join(__dirname, "public")))
app.use(express.json({ limit: '10mb' }))
app.use(bodyParser.urlencoded({ extended: false, limit: '10mb' }))


app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: true,
    cookie: {
        secure: APP_MODE,
        httpOnly: true
    }
}))

// Swagger Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use(router)
apis(app)

const PORT = process.env.PORT || 8000

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`)
});
