import swaggerJSDoc from "swagger-jsdoc";
import swaggerUi from "swagger-ui-express";

const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Sistem Informasi RW API',
            version: '1.0.0',
            description: 'API Documentation untuk Sistem Informasi RW',
        },
        servers: [
            {
                url: 'http://localhost:8080',
                description: 'Development server',
            },
        ],
    },
    apis: ['./src/controllers/*.js'], 
};

const swaggerSpec = swaggerJSDoc(options);
export {swaggerSpec, swaggerUi};
