const app = require('./app');
const { connectDatabase } = require('./config/db');
const { env } = require('./config/env');

async function bootstrap() {
  await connectDatabase();
  app.listen(env.PORT, () => {
    console.log(`CashFlow API server listening on http://localhost:${env.PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
