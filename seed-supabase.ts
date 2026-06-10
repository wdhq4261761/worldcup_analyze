import { initDatabase } from './server/db/migrate.js';
import { seedDatabase } from './server/db/seed.js';
import { refreshFromDatabase } from './server/data/worldcupData.js';

async function main() {
  console.log('Starting Supabase database initialization...');
  try {
    await initDatabase();
    console.log('Tables created successfully');
    await seedDatabase();
    console.log('Seed data imported successfully');
    await refreshFromDatabase();
    console.log('All done!');
  } catch (err) {
    console.error('Error:', err);
    process.exit(1);
  }
  process.exit(0);
}

main();
