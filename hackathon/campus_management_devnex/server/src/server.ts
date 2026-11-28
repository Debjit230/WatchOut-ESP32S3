import { env } from './config/env';
import app from './app';

// Start the Express server on the validated port
app.listen(env.PORT, () => {
  console.log(`🚀 Server running at http://localhost:${env.PORT}`);
  console.log(`🩺 Health check: http://localhost:${env.PORT}/api/health`);
  console.log(`🌐 Allowed CORS origin: ${env.CLIENT_URL}`);
});
