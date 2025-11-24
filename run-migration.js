const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://localhost/echo_db'
});

async function runMigration() {
    try {
        console.log('🔄 Running migration: Add mentions table...\n');

        // Define the list of migration files to run
        const migrationFiles = [
            '004_add_user_presence.sql',
            '005_add_notifications.sql',
            '006_add_reactions.sql',
            '007_add_mentions_table.sql'
        ];
        for (const file of migrationFiles) {
            const migrationPath = path.join(__dirname, 'database', 'migrations', file);
            console.log(`  Executing ${file}...`);
            const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
            await pool.query(migrationSQL);
            console.log(`  ✅ ${file} executed.`);
        }

        console.log('✅ All migrations completed successfully!');
        console.log('\nChanges made:');
        console.log('  - Created reactions table');
        console.log('  - Added indexes for performance');
        console.log('  - Added unique constraint (one emoji per user per message)\n');

        await pool.end();
    } catch (error) {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    }
}

runMigration();
