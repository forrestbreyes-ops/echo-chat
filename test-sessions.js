const { Pool } = require('pg');

const pool = new Pool({
    connectionString: 'postgresql://localhost/echo_db'
});

async function testSessionTracking() {
    try {
        console.log('\n📊 Testing Session Tracking Implementation\n');
        console.log('='.repeat(50));

        // Check if sessions table exists and is empty
        const result = await pool.query('SELECT COUNT(*) as count FROM sessions');
        console.log(`\n✅ Sessions table exists!`);
        console.log(`   Current sessions: ${result.rows[0].count}`);

        // Check table structure
        const structure = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'sessions'
      ORDER BY ordinal_position
    `);

        console.log(`\n📋 Table Structure:`);
        structure.rows.forEach(col => {
            console.log(`   - ${col.column_name}: ${col.data_type}`);
        });

        // Check indexes
        const indexes = await pool.query(`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE tablename = 'sessions'
    `);

        console.log(`\n🔍 Indexes (${indexes.rows.length}):`);
        indexes.rows.forEach(idx => {
            console.log(`   - ${idx.indexname}`);
        });

        console.log(`\n✨ Session tracking is ready to use!`);
        console.log(`\nNext steps:`);
        console.log(`  1. Try logging in through the app`);
        console.log(`  2. Check if session is created in database`);
        console.log(`  3. Test multi-tab authentication\n`);

        await pool.end();
    } catch (error) {
        console.error('❌ Test failed:', error);
        process.exit(1);
    }
}

testSessionTracking();
