require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { connectDb, getDb, closeDb } = require('./db');

const OLD_BACKEND_DIR = process.env.OLD_BACKEND_DIR || path.join(__dirname, '../legacy-data');

async function migrateTable(tableName, schema = 'default') {
  const db = getDb();
  const filePath = path.join(OLD_BACKEND_DIR, 'configs', schema, `${tableName}.json`);
  
  if (!fs.existsSync(filePath)) {
    console.log(`⏭️  Skipping ${tableName} (file not found)`);
    return;
  }
  
  try {
    const fileContent = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(fileContent);
    
    if (!Array.isArray(data) || data.length === 0) {
      console.log(`⏭️  Skipping ${tableName} (empty)`);
      return;
    }
    
    // Filter out deleted records
    const activeData = data.filter(item => !item._deleted);
    
    if (activeData.length === 0) {
      console.log(`⏭️  Skipping ${tableName} (all deleted)`);
      return;
    }
    
    // Clear existing data for this schema
    await db.collection(tableName).deleteMany({ _schema: schema });
    
    // Insert data
    await db.collection(tableName).insertMany(activeData, { ordered: false });
    
    console.log(`✅ Migrated ${tableName}: ${activeData.length} records`);
  } catch (error) {
    if (error.code === 11000) {
      console.log(`⚠️  ${tableName}: Some duplicates skipped`);
    } else {
      console.error(`❌ Error migrating ${tableName}:`, error.message);
    }
  }
}

async function migrate() {
  console.log('🚀 Starting migration from file-based to MongoDB...\n');
  
  await connectDb();
  
  const tables = [
    'profiles',
    'scenes',
    'shot_bundles',
    'outfits',
    'categories',
    'queue',
    'queue_metadata',
    'generated_images',
    'scene_outfits',
    'identity_images',
    'app_settings',
    'site_config',
    'tracking_info',
    'config_workflows'
  ];
  
  // Migrate default schema
  console.log('📦 Migrating schema: default\n');
  for (const table of tables) {
    await migrateTable(table, 'default');
  }
  
  // Migrate dev schema if exists
  const devDir = path.join(OLD_BACKEND_DIR, 'configs', 'dev');
  if (fs.existsSync(devDir)) {
    console.log('\n📦 Migrating schema: dev\n');
    for (const table of tables) {
      await migrateTable(table, 'dev');
    }
  }
  
  console.log('\n✅ Migration completed!');
  console.log('\n📊 Collection stats:');
  
  const db = getDb();
  const collections = await db.listCollections().toArray();
  
  for (const col of collections) {
    const count = await db.collection(col.name).countDocuments();
    console.log(`   ${col.name}: ${count} documents`);
  }
  
  await closeDb();
}

// Run migration
migrate().catch(error => {
  console.error('❌ Migration failed:', error);
  process.exit(1);
});
