#!/usr/bin/env node

/**
 * CyberSec Toolkit Sync Service
 * 
 * This service automatically syncs cybersecurity tools and commands data from Notion database 
 * to GitHub repository. It fetches data from Notion, converts it to CSV and Markdown files, 
 * and pushes them to the specified GitHub repository.
 * 
 * @author Santino
 * @version 1.0.0
 */

import dotenv from 'dotenv';
import cron from 'node-cron';
import { logger } from './utils/logger.js';
import { NotionService } from './services/notion.js';
import { GitHubService } from './services/github.js';
import { DataProcessor } from './services/dataProcessor.js';
import { SyncManager } from './services/syncManager.js';

// Load environment variables
dotenv.config();

/**
 * Main application class
 */
class CyberSecToolkitSyncApp {
  constructor() {
    this.notionService = null;
    this.githubService = null;
    this.dataProcessor = null;
    this.syncManager = null;
    this.isRunning = false;
  }

  /**
   * Initialize all services
   */
  async initialize() {
    try {
      logger.info('🚀 Initializing CyberSec Toolkit Sync Service...');

      // Validate environment variables
      this.validateEnvironment();

      // Initialize services
      this.notionService = new NotionService();
      this.githubService = new GitHubService();
      this.dataProcessor = new DataProcessor();
      this.syncManager = new SyncManager(
        this.notionService,
        this.githubService,
        this.dataProcessor
      );

      logger.info('✅ All services initialized successfully');
    } catch (error) {
      logger.error('❌ Failed to initialize services:', error);
      throw error;
    }
  }

  /**
   * Validate required environment variables
   */
  validateEnvironment() {
    const requiredVars = [
      'NOTION_API_KEY',
      'NOTION_DATABASE_ID',
      'GITHUB_TOKEN',
      'GITHUB_REPO_OWNER',
      'GITHUB_REPO_NAME'
    ];

    const missing = requiredVars.filter(varName => !process.env[varName]);
    
    if (missing.length > 0) {
      throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }

    logger.info('✅ Environment variables validated');
  }

  /**
   * Start the sync service
   */
  async start() {
    try {
      await this.initialize();
      
      // Run initial sync
      await this.runSync();

      // Schedule periodic sync
      const intervalMinutes = parseInt(process.env.SYNC_INTERVAL_MINUTES) || 60;
      const cronExpression = `*/${intervalMinutes} * * * *`;
      
      logger.info(`⏰ Scheduling sync every ${intervalMinutes} minutes`);
      
      cron.schedule(cronExpression, async () => {
        await this.runSync();
      });

      this.isRunning = true;
      logger.info('🎉 Sync service started successfully');
      
      // Keep the process alive
      process.on('SIGINT', () => this.shutdown());
      process.on('SIGTERM', () => this.shutdown());
      
    } catch (error) {
      logger.error('❌ Failed to start sync service:', error);
      process.exit(1);
    }
  }

  /**
   * Run a single sync operation
   */
  async runSync() {
    try {
      logger.info('🔄 Starting sync operation...');
      
      const result = await this.syncManager.syncWithCleanup();
      
      if (result.success) {
        logger.info('✅ Sync completed successfully', {
          csvFiles: result.csvFiles?.length || 0,
          markdownFiles: result.markdownFiles?.length || 0,
          recordsProcessed: result.recordsProcessed || 0
        });
      } else {
        logger.error('❌ Sync failed:', result.error);
      }
      
    } catch (error) {
      logger.error('❌ Sync operation failed:', error);
    }
  }

  /**
   * Graceful shutdown
   */
  async shutdown() {
    if (this.isRunning) {
      logger.info('🛑 Shutting down sync service...');
      this.isRunning = false;
      process.exit(0);
    }
  }
}

// Start the application
const app = new CyberSecToolkitSyncApp();
app.start().catch(error => {
  logger.error('💥 Fatal error:', error);
  process.exit(1);
});