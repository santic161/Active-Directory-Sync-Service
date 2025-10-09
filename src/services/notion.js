/**
 * Notion Service
 * 
 * Handles all interactions with Notion API including:
 * - Fetching database records
 * - Processing Notion properties
 * - Handling pagination
 * - Error handling and retries
 */

import { Client } from '@notionhq/client';
import { logger } from '../utils/logger.js';

export class NotionService {
  constructor() {
    this.client = new Client({
      auth: process.env.NOTION_API_KEY,
    });
    this.databaseId = process.env.NOTION_DATABASE_ID;
  }

  /**
   * Fetch all records from Notion database
   * @returns {Promise<Array>} Array of Notion page objects
   */
  async fetchAllRecords() {
    try {
      logger.info('📥 Fetching records from Notion database...');
      
      const records = [];
      let hasMore = true;
      let startCursor = undefined;

      while (hasMore) {
        const response = await this.client.databases.query({
          database_id: this.databaseId,
          start_cursor: startCursor,
          page_size: 100, // Maximum page size
        });

        records.push(...response.results);
        hasMore = response.has_more;
        startCursor = response.next_cursor;

        logger.debug(`Fetched ${response.results.length} records, hasMore: ${hasMore}`);
      }

      logger.info(`✅ Successfully fetched ${records.length} records from Notion`);
      return records;
    } catch (error) {
      logger.error('❌ Failed to fetch records from Notion:', error);
      throw error;
    }
  }

  /**
   * Extract properties from a Notion page
   * @param {Object} page - Notion page object
   * @returns {Object} Extracted properties
   */
  extractPageProperties(page) {
    const properties = page.properties;
    const extracted = {};

    // Extract Command property
    if (properties.Command?.title) {
      extracted.Command = properties.Command.title
        .map(title => title.plain_text)
        .join('');
    }

    // Extract Cmd property
    if (properties.Cmd?.rich_text) {
      extracted.Cmd = properties.Cmd.rich_text
        .map(text => text.plain_text)
        .join('');
    }

    // Extract Page property (URL)
    if (properties.Page?.url) {
      extracted.Page = properties.Page.url;
    }

    // Extract Tags property
    if (properties.Tags?.multi_select) {
      extracted.Tags = properties.Tags.multi_select
        .map(tag => tag.name)
        .join(', ');
    }

    // Extract additional properties if they exist
    if (properties.Description?.rich_text) {
      extracted.Description = properties.Description.rich_text
        .map(text => text.plain_text)
        .join('');
    }

    if (properties.Category?.select) {
      extracted.Category = properties.Category.select.name;
    }

    if (properties.Priority?.select) {
      extracted.Priority = properties.Priority.select.name;
    }

    // Add metadata
    extracted.id = page.id;
    extracted.created_time = page.created_time;
    extracted.last_edited_time = page.last_edited_time;

    return extracted;
  }

  /**
   * Process all records and extract properties
   * @returns {Promise<Array>} Array of processed records
   */
  async processAllRecords() {
    try {
      const pages = await this.fetchAllRecords();
      
      const processedRecords = pages.map(page => {
        const properties = this.extractPageProperties(page);
        
        // Skip pages without required fields
        if (!properties.Command || !properties.Cmd) {
          logger.warn(`Skipping page ${page.id} - missing required fields`);
          return null;
        }

        return properties;
      }).filter(record => record !== null);

      logger.info(`✅ Processed ${processedRecords.length} valid records`);
      return processedRecords;
    } catch (error) {
      logger.error('❌ Failed to process records:', error);
      throw error;
    }
  }

  /**
   * Test connection to Notion API
   * @returns {Promise<boolean>} True if connection is successful
   */
  async testConnection() {
    try {
      await this.client.databases.retrieve({
        database_id: this.databaseId,
      });
      logger.info('✅ Notion API connection successful');
      return true;
    } catch (error) {
      logger.error('❌ Notion API connection failed:', error);
      return false;
    }
  }

  /**
   * Get database schema information
   * @returns {Promise<Object>} Database schema
   */
  async getDatabaseSchema() {
    try {
      const database = await this.client.databases.retrieve({
        database_id: this.databaseId,
      });
      
      const schema = {
        title: database.title?.[0]?.plain_text || 'Untitled Database',
        properties: Object.keys(database.properties),
        created_time: database.created_time,
        last_edited_time: database.last_edited_time,
      };

      logger.info('📋 Database schema retrieved:', schema);
      return schema;
    } catch (error) {
      logger.error('❌ Failed to get database schema:', error);
      throw error;
    }
  }
}
