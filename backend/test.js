require('dotenv').config();
const { connectDb, getDb, closeDb, ObjectId } = require('./db');

async function testAPI() {
  console.log('🧪 Testing MongoDB Backend API\n');
  
  await connectDb();
  const db = getDb();
  
  try {
    // Test 1: Insert test profile
    console.log('1️⃣  Testing INSERT...');
    const testProfile = {
      _id: 'test_profile_' + Date.now(),
      id: 'test_profile_' + Date.now(),
      _schema: 'default',
      _created_at: new Date().toISOString(),
      name: 'Test User',
      data: { age: 25 }
    };
    
    await db.collection('profiles').insertOne(testProfile);
    console.log('   ✅ Insert successful\n');
    
    // Test 2: Read profile
    console.log('2️⃣  Testing READ...');
    const found = await db.collection('profiles').findOne({ _id: testProfile._id });
    console.log('   ✅ Read successful:', found.name, '\n');
    
    // Test 3: Update profile
    console.log('3️⃣  Testing UPDATE...');
    await db.collection('profiles').updateOne(
      { _id: testProfile._id },
      { $set: { name: 'Updated User', _updated_at: new Date().toISOString() } }
    );
    const updated = await db.collection('profiles').findOne({ _id: testProfile._id });
    console.log('   ✅ Update successful:', updated.name, '\n');
    
    // Test 4: Bulk insert
    console.log('4️⃣  Testing BULK INSERT...');
    const bulkItems = [
      { _id: 'bulk_1', id: 'bulk_1', _schema: 'default', name: 'Bulk 1' },
      { _id: 'bulk_2', id: 'bulk_2', _schema: 'default', name: 'Bulk 2' },
    ];
    await db.collection('profiles').insertMany(bulkItems, { ordered: false });
    console.log('   ✅ Bulk insert successful\n');
    
    // Test 5: Query with filter
    console.log('5️⃣  Testing QUERY with filter...');
    const results = await db.collection('profiles').find({ _schema: 'default' }).limit(5).toArray();
    console.log(`   ✅ Query successful: ${results.length} results\n`);
    
    // Test 6: Delete
    console.log('6️⃣  Testing DELETE...');
    await db.collection('profiles').deleteMany({ 
      _id: { $in: [testProfile._id, 'bulk_1', 'bulk_2'] } 
    });
    console.log('   ✅ Delete successful\n');
    
    // Test 7: Queue metadata atomic increment
    console.log('7️⃣  Testing ATOMIC INCREMENT (queue_metadata)...');
    const result = await db.collection('queue_metadata').findOneAndUpdate(
      { _id: 'queue_meta' },
      { 
        $inc: { version: 1 },
        $set: { last_modified: new Date().toISOString() }
      },
      { returnDocument: 'after', upsert: true }
    );
    console.log('   ✅ Atomic increment successful, version:', result.version, '\n');
    
    // Test 8: Performance test
    console.log('8️⃣  Testing PERFORMANCE (100 reads)...');
    const startTime = Date.now();
    for (let i = 0; i < 100; i++) {
      await db.collection('queue_metadata').findOne({ _id: 'queue_meta' });
    }
    const elapsed = Date.now() - startTime;
    console.log(`   ✅ 100 reads in ${elapsed}ms (avg: ${(elapsed/100).toFixed(2)}ms)\n`);
    
    console.log('✅ All tests passed!\n');
    
    // Show collections
    console.log('📊 Available collections:');
    const collections = await db.listCollections().toArray();
    for (const col of collections) {
      const count = await db.collection(col.name).countDocuments();
      console.log(`   - ${col.name}: ${count} documents`);
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  } finally {
    await closeDb();
  }
}

testAPI();
