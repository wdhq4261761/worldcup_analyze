/**
 * local server entry file, for local development
 */
import app from './app.js';
import { initDatabase } from './db/migrate.js';
import { seedDatabase } from './db/seed.js';
import { refreshFromDatabase } from './data/worldcupData.js';
import { startDailyResultScheduler } from './services/dailyResultScheduler.js';

/**
 * start server with port
 */
const PORT = process.env.PORT || 3001;

async function bootstrap() {
  // 初始化数据库表结构
  await initDatabase();
  // 导入种子数据（如果数据库为空）
  await seedDatabase();
  // 从数据库加载核心数据到内存
  await refreshFromDatabase();

  const server = app.listen(PORT, () => {
    console.log(`Server ready on port ${PORT}`);
  });

  startDailyResultScheduler();

  process.on('SIGTERM', () => {
    console.log('SIGTERM signal received');
    server.close(() => {
      console.log('Server closed');
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    console.log('SIGINT signal received');
    server.close(() => {
      console.log('Server closed');
      process.exit(0);
    });
  });
}

bootstrap().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
