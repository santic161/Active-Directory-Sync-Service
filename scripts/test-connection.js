#!/usr/bin/env node

/**
 * Connection Test Script
 * 
 * Tests connections to Notion and GitHub APIs
 * Run this script to verify your credentials and setup
 */

import dotenv from 'dotenv';
import { NotionService } from '../src/services/notion.js';
import { GitHubService } from '../src/services/github.js';
import { logger } from '../src/utils/logger.js';

// Load environment variables
dotenv.config();

async function testConnections() {
  console.log('🔍 Testing connections...\n');

  try {
    // Test Notion connection
    console.log('📝 Testing Notion API connection...');
    const notionService = new NotionService();
    const notionConnected = await notionService.testConnection();
    
    if (notionConnected) {
      console.log('✅ Notion API connection successful');
      
      // Get database schema
      try {
        const schema = await notionService.getDatabaseSchema();
        console.log(`📋 Database: ${schema.title}`);
        console.log(`📊 Properties: ${schema.properties.join(', ')}`);
      } catch (error) {
        console.log('⚠️  Could not retrieve database schema:', error.message);
      }
    } else {
      console.log('❌ Notion API connection failed');
    }

    console.log('');

    // Test GitHub connection
    console.log('🐙 Testing GitHub API connection...');
    const githubService = new GitHubService();
    const githubConnected = await githubService.testConnection();
    
    if (githubConnected) {
      console.log('✅ GitHub API connection successful');
      
      // Get repository info
      try {
        const repoInfo = await githubService.getRepositoryInfo();
        console.log(`📁 Repository: ${repoInfo.fullName}`);
        console.log(`🌿 Default branch: ${repoInfo.defaultBranch}`);
        console.log(`📅 Last updated: ${repoInfo.lastUpdated}`);
      } catch (error) {
        console.log('⚠️  Could not retrieve repository info:', error.message);
      }
    } else {
      console.log('❌ GitHub API connection failed');
    }

    console.log('');

    // Test data processing
    console.log('⚙️  Testing data processing...');
    try {
      const records = await notionService.processAllRecords();
      console.log(`✅ Data processing successful: ${records.length} records found`);
      
      if (records.length > 0) {
        console.log('📋 Sample record:');
        console.log(JSON.stringify(records[0], null, 2));
      }
    } catch (error) {
      console.log('❌ Data processing failed:', error.message);
    }

    console.log('\n🎉 Connection test completed!');

  } catch (error) {
    console.error('💥 Test failed:', error);
    process.exit(1);
  }
}

// Run the test
testConnections().catch(error => {
  console.error('💥 Fatal error:', error);
  process.exit(1);
});
