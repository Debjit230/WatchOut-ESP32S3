import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import apiRoutes from './routes';
import { notFound } from './middleware/notFound';
import { errorHandler } from './middleware/errorHandler';

const app = express();

// 1. Set security-related HTTP headers
app.use(helmet());

// 2. Log incoming HTTP requests in the terminal
app.use(morgan('dev'));

// 3. Parse incoming JSON payloads
app.use(express.json());

// 4. Allow cross-origin requests only from the configured React client origin
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

// 5. Mount REST API routes under /api
app.use('/api', apiRoutes);

// 6. Handle unmatched routes (404) and forward all errors to errorHandler
app.use(notFound);
app.use(errorHandler);

export default app;
