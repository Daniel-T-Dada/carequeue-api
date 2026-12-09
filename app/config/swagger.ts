import fs from 'node:fs';
import { Express, Request, Response } from 'express';
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { env } from '@/config/env.js';

const apiFiles = fs.existsSync('./app')
    ? ['./app/index.ts', './app/routes/*.ts', './app/models/*.ts']
    : ['./dist/index.js', './dist/routes/*.js', './dist/models/*.js'];

const swaggerOptions: swaggerJsdoc.Options = {
    definition: {
        openapi: '3.0.3',
        info: {
            title: 'CareQueue API',
            version: '1.0.0',
            description:
                'Live Hospital Emergency & Outpatient Queue Finder API for Patients and Hospital Front-Desk Staff.',
        },
        servers: [
            {
                url: `http://localhost:${env.PORT}`,
                description: 'Local Development Server',
            },
        ],
        tags: [
            { name: 'Health', description: 'Server status & diagnostics' },
            { name: 'Auth', description: 'Registration, login, staff hospital assignment & session' },
            { name: 'Users', description: 'Patient profile & Emergency Medical ID' },
            { name: 'Hospitals', description: 'Nearby hospital discovery, wait times & facility settings' },
            { name: 'Queues', description: 'Patient queue passes, walk-ins & front-desk queue management' },
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                    description: 'Paste the JWT token returned from /api/auth/signin or /api/auth/signup',
                },
            },
            schemas: {
                ErrorResponse: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', example: false },
                        message: { type: 'string', example: 'Validation error or unauthorized access' },
                    },
                },
            },
        },
    },
    apis: apiFiles,
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

export const setupSwagger = (app: Express): void => {
    // Raw OpenAPI JSON (useful for importing into Postman or Insomnia)
    app.get('/api/docs.json', (_req: Request, res: Response) => {
        res.setHeader('Content-Type', 'application/json');
        res.send(swaggerSpec);
    });

    // Interactive Swagger UI
    app.use(
        '/api/docs',
        swaggerUi.serve,
        swaggerUi.setup(swaggerSpec, {
            explorer: true,
            customSiteTitle: 'CareQueue API Docs',
        })
    );
};