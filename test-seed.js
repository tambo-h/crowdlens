#!/usr/bin/env node

import { seedProductivityData } from './src/services/productivity-service';

async function testSeedProductivityData() {
  try {
    console.log('Testing seedProductivityData...');
    
    // Generate a test user ID
    const testUserId = `test_user_${Date.now()}`;
    
    // Call the seed function
    const result = await seedProductivityData(testUserId);
    
    if (result.success) {
      console.log('✅ seedProductivityData executed successfully');
      
      if (result.alreadySeeded) {
        console.log('ℹ️  Data already seeded for this user');
      } else {
        console.log('✅ New user data seeded successfully');
        console.log('✅ Quitting Sugar skill track should now be available');
        console.log('');
        console.log('Features demonstrated in the Quitting Sugar track:');
        console.log('  - 1 completed task (example task which is already done)');
        console.log('  - 1 overdue task (Replace soda with sparkling water) - should show fire effect');
        console.log('  - 1 task with steps showing progress (Reduce daily sugar intake by 25%)');
        console.log('  - 1 task with resources (Find healthy dessert alternatives)');
        console.log('  - 1 task with both steps and deadlines (Read nutrition labels daily)');
        console.log('  - Track-level deadline set for 30 days from now');
      }
    } else {
      console.log('❌ seedProductivityData failed');
      process.exit(1);
    }
  } catch (error) {
    console.error('❌ Error testing seedProductivityData:', error);
    process.exit(1);
  }
}

testSeedProductivityData();