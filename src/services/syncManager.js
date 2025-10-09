/**
 * Sync Manager Service
 * 
 * Orchestrates the entire sync process including:
 * - Coordinating between Notion, GitHub, and DataProcessor services
 * - Managing sync operations and error handling
 * - Providing sync status and reporting
 */

import { logger } from '../utils/logger.js';

export class SyncManager {
  constructor(notionService, githubService, dataProcessor) {
    this.notionService = notionService;
    this.githubService = githubService;
    this.dataProcessor = dataProcessor;
    this.lastSyncTime = null;
    this.syncStats = {
      totalSyncs: 0,
      successfulSyncs: 0,
      failedSyncs: 0,
      lastError: null,
    };
  }

  /**
   * Perform a complete sync operation with cleanup
   * @param {Object} options - Sync options
   * @param {boolean} options.cleanupBefore - Clean before uploading (default: true)
   * @param {Array} options.cleanupPatterns - Patterns for cleanup (optional)
   * @returns {Promise<Object>} Sync result with status and details
   */
  async sync(options = {}) {
    const { 
      cleanupBefore = true, 
      cleanupPatterns = [] 
    } = options;

    const syncStartTime = new Date();
    logger.info('🚀 Starting sync operation...');

    try {
      // Step 1: Test connections
      await this.testConnections();

      // Step 2: Fetch data from Notion
      const notionRecords = await this.notionService.processAllRecords();
      
      if (notionRecords.length === 0) {
        logger.warn('⚠️ No records found in Notion database');
        return {
          success: true,
          message: 'No records to sync',
          recordsProcessed: 0,
        };
      }

      // Step 3: Process data
      const processedData = await this.dataProcessor.processRecords(notionRecords);

      // Step 4: Clean up old files before uploading new ones
      let cleanupResult = null;
      if (cleanupBefore) {
        const newFilenames = [
          processedData.csv.filename,
          ...processedData.markdownFiles.map(f => f.filename)
        ];
        
        cleanupResult = await this.cleanupOldFiles(newFilenames, cleanupPatterns);
      }

      // Step 5: Upload files to GitHub
      const uploadResult = await this.uploadFilesToGitHub(processedData);

      // Step 6: Update sync statistics
      this.updateSyncStats(true, null, processedData.recordsProcessed);
      this.lastSyncTime = syncStartTime;

      const syncDuration = Date.now() - syncStartTime.getTime();
      
      logger.info('✅ Sync completed successfully', {
        duration: `${syncDuration}ms`,
        recordsProcessed: processedData.recordsProcessed,
        filesUploaded: uploadResult.filesUploaded,
        filesDeleted: cleanupResult?.deletedCount || 0,
      });

      return {
        success: true,
        message: 'Sync completed successfully',
        recordsProcessed: processedData.recordsProcessed,
        csvFiles: [processedData.csv.filename],
        markdownFiles: processedData.markdownFiles.map(f => f.filename),
        filesUploaded: uploadResult.filesUploaded,
        filesDeleted: cleanupResult?.deletedCount || 0,
        syncDuration: syncDuration,
        cleanup: cleanupResult,
      };

    } catch (error) {
      this.updateSyncStats(false, error.message, 0);
      
      logger.error('❌ Sync operation failed:', error);
      
      return {
        success: false,
        error: error.message,
        recordsProcessed: 0,
      };
    }
  }

  /**
   * Clean up old files from GitHub
   * @param {Array} keepFiles - List of filenames to keep (new files)
   * @param {Array} patterns - Patterns for files to delete (optional)
   * @returns {Promise<Object>} Cleanup result
   */
  async cleanupOldFiles(keepFiles = [], patterns = []) {
    try {
      logger.info('🧹 Cleaning up old files...');

      // Use patterns if provided, otherwise clean all except keepFiles
      const cleanupResult = await this.githubService.cleanupDocsFolder(keepFiles, patterns);

      if (cleanupResult.deletedCount > 0) {
        logger.info(`✅ Cleanup successful: ${cleanupResult.deletedCount} old files removed`);
      } else {
        logger.info('📝 No old files to clean up');
      }

      return cleanupResult;

    } catch (error) {
      logger.error('❌ Cleanup failed:', error);
      // Don't throw error here - cleanup failure shouldn't stop the sync
      return {
        success: false,
        error: error.message,
        deletedCount: 0,
      };
    }
  }

  /**
   * Sync with specific cleanup patterns
   * @param {Array} cleanupPatterns - Patterns for files to clean (e.g., ['*.csv', 'data-*.md'])
   * @returns {Promise<Object>} Sync result
   */
  async syncWithCleanup(cleanupPatterns = []) {
    return this.sync({
      cleanupBefore: true,
      cleanupPatterns: cleanupPatterns,
    });
  }

  /**
   * Sync without cleanup (preserve existing files)
   * @returns {Promise<Object>} Sync result
   */
  async syncWithoutCleanup() {
    return this.sync({
      cleanupBefore: false,
    });
  }

  /**
   * Clean up only - remove old files without syncing new data
   * @param {Array} patterns - Patterns for files to delete
   * @returns {Promise<Object>} Cleanup result
   */
  async cleanupOnly(patterns = []) {
    logger.info('🧹 Performing cleanup only...');

    try {
      await this.testConnections();
      const result = await this.githubService.cleanupDocsFolder([], patterns);
      
      logger.info('✅ Cleanup-only operation completed');
      return result;
      
    } catch (error) {
      logger.error('❌ Cleanup-only operation failed:', error);
      throw error;
    }
  }

  /**
   * Test connections to external services
   * @returns {Promise<void>}
   */
  async testConnections() {
    logger.info('🔍 Testing connections...');

    const notionConnected = await this.notionService.testConnection();
    const githubConnected = await this.githubService.testConnection();

    if (!notionConnected) {
      throw new Error('Failed to connect to Notion API');
    }

    if (!githubConnected) {
      throw new Error('Failed to connect to GitHub API');
    }

    logger.info('✅ All connections successful');
  }

  /**
   * Upload all generated files to GitHub
   * @param {Object} processedData - Processed data with files
   * @returns {Promise<Object>} Upload result
   */
  async uploadFilesToGitHub(processedData) {
    try {
      logger.info('📤 Uploading files to GitHub...');

      const files = [];
      const commitMessage = this.generateCommitMessage(processedData.recordsProcessed);

      // Add CSV file
      if (processedData.csv.content) {
        files.push({
          path: this.githubService.getDocsFilePath(processedData.csv.filename),
          content: processedData.csv.content,
        });
      }

      // Add Markdown files
      for (const markdownFile of processedData.markdownFiles) {
        files.push({
          path: this.githubService.getDocsFilePath(markdownFile.filename),
          content: markdownFile.content,
        });
      }

      // Add index.json
      // files.push({
      //   path: this.githubService.getDocsFilePath(processedData.index.filename),
      //   content: processedData.index.content,
      // });

      // Upload all files
      await this.githubService.uploadMultipleFiles(files, commitMessage);

      logger.info(`✅ Successfully uploaded ${files.length} files to GitHub`);

      return {
        filesUploaded: files.length,
        commitMessage: commitMessage,
      };

    } catch (error) {
      logger.error('❌ Failed to upload files to GitHub:', error);
      throw error;
    }
  }

  /**
   * Generate commit message for the sync
   * @param {number} recordCount - Number of records processed
   * @returns {string} Commit message
   */
  generateCommitMessage(recordCount) {
    const timestamp = new Date().toISOString();
    return `🤖 Auto-sync from Notion: ${recordCount} records updated (${timestamp})`;
  }

  /**
   * Update sync statistics
   * @param {boolean} success - Whether sync was successful
   * @param {string|null} error - Error message if failed
   * @param {number} recordsProcessed - Number of records processed
   */
  updateSyncStats(success, error, recordsProcessed) {
    this.syncStats.totalSyncs++;
    
    if (success) {
      this.syncStats.successfulSyncs++;
    } else {
      this.syncStats.failedSyncs++;
      this.syncStats.lastError = error;
    }
  }

  /**
   * Get sync status and statistics
   * @returns {Object} Sync status information
   */
  getSyncStatus() {
    return {
      lastSyncTime: this.lastSyncTime,
      stats: this.syncStats,
      isHealthy: this.syncStats.failedSyncs === 0 || 
                 (this.syncStats.totalSyncs > 0 && 
                  this.syncStats.successfulSyncs / this.syncStats.totalSyncs > 0.8),
    };
  }

  /**
   * Perform a dry run (test without uploading)
   * @returns {Promise<Object>} Dry run result
   */
  async dryRun() {
    logger.info('🧪 Performing dry run...');

    try {
      // Test connections
      await this.testConnections();

      // Fetch and process data
      const notionRecords = await this.notionService.processAllRecords();
      const processedData = await this.dataProcessor.processRecords(notionRecords);

      logger.info('✅ Dry run completed successfully');

      return {
        success: true,
        recordsFound: notionRecords.length,
        recordsProcessed: processedData.recordsProcessed,
        filesToUpload: {
          csv: processedData.csv.filename,
          markdown: processedData.markdownFiles.length,
          // index: processedData.index.filename,
        },
        sampleData: {
          csvPreview: processedData.csv.content.substring(0, 200) + '...',
          markdownPreview: processedData.markdownFiles[0]?.content.substring(0, 200) + '...',
        },
      };

    } catch (error) {
      logger.error('❌ Dry run failed:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }
}
