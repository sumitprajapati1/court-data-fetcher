import { initDatabase } from './database.js';
import dotenv from 'dotenv';
dotenv.config({path: '.env'});

async function migrate() {
  try {
    console.log('🔄 Starting database migration...');
    
    await initDatabase();
    
    console.log('✅ Database migration completed successfully!');
    console.log('📊 Database location:', process.env.DATABASE_URL || './database.sqlite');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Database migration failed:', error);
    process.exit(1);
  }
}

migrate();