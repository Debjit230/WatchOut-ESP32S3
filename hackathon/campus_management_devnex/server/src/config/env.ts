import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';

// Load environment variables from server/.env regardless of current working directory
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// Define and validate required environment variables
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(1, 'JWT_SECRET is required'),
  JWT_EXPIRES_IN: z.string().default('1d'),
  CLIENT_URL: z.string().url('CLIENT_URL must be a valid URL').default('http://localhost:5173'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  console.error('Make sure you copied server/.env.example to server/.env.');
  process.exit(1);
}

// Export validated, strongly-typed config
export const env = parsed.data;
