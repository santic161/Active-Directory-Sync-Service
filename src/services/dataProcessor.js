/**
 * Data Processor Service
 * 
 * Handles data transformation and file generation including:
 * - CSV generation
 * - Markdown generation
 * - Data validation and cleaning
 * - Template processing
 */

import { stringify } from 'csv-stringify';
import fs from 'fs-extra';
import path from 'path';
import { logger } from '../utils/logger.js';

export class DataProcessor {
  constructor() {
    this.csvPrefix = process.env.CSV_FILENAME_PREFIX || 'Tools CMD Database';
    this.markdownTemplatePath = process.env.MARKDOWN_TEMPLATE_PATH || './templates/markdown-template.md';
  }

  /**
   * Generate CSV content from records
   * @param {Array} records - Array of processed records
   * @returns {Promise<string>} CSV content
   */
  async generateCSV(records) {
    try {
      logger.info(`📊 Generating CSV from ${records.length} records`);

      if (records.length === 0) {
        logger.warn('No records to process for CSV generation');
        return '';
      }

      // Define CSV columns
      const columns = ['Command', 'Cmd', 'Page', 'Tags'];
      
      // Prepare data for CSV
      const csvData = records.map(record => ({
        Command: record.Command || '',
        Cmd: record.Cmd || '',
        Page: record.Page || '',
        Tags: record.Tags || '',
      }));

      // Generate CSV content
      const csvContent = await new Promise((resolve, reject) => {
        stringify(csvData, {
          header: true,
          columns: columns,
          delimiter: ',',
          quoted: true,
          quoted_empty: true,
        }, (err, output) => {
          if (err) reject(err);
          else resolve(output);
        });
      });

      logger.info('✅ CSV content generated successfully');
      return csvContent;
    } catch (error) {
      logger.error('❌ Failed to generate CSV:', error);
      throw error;
    }
  }

  /**
   * Generate individual Markdown files for each record
   * @param {Array} records - Array of processed records
   * @returns {Promise<Array>} Array of {filename, content} objects
   */
  async generateMarkdownFiles(records) {
    try {
      logger.info(`📝 Generating Markdown files from ${records.length} records`);

      const markdownFiles = [];

      for (const record of records) {
        const filename = this.generateMarkdownFilename(record.Command);
        const content = await this.generateMarkdownContent(record);
        
        markdownFiles.push({
          filename,
          content,
          record: record,
        });
      }

      logger.info(`✅ Generated ${markdownFiles.length} Markdown files`);
      return markdownFiles;
    } catch (error) {
      logger.error('❌ Failed to generate Markdown files:', error);
      throw error;
    }
  }

  /**
   * Generate Markdown content for a single record
   * @param {Object} record - Record data
   * @returns {Promise<string>} Markdown content
   */
  async generateMarkdownContent(record) {
    try {
      // Load template if it exists
      let template = '';
      try {
        template = await fs.readFile(this.markdownTemplatePath, 'utf8');
      } catch (error) {
        // Use default template if file doesn't exist
        template = this.getDefaultMarkdownTemplate();
      }

      // Replace template variables
      const content = template
        .replace(/\{\{Command\}\}/g, record.Command || '')
        .replace(/\{\{Cmd\}\}/g, record.Cmd || '')
        .replace(/\{\{Page\}\}/g, record.Page || '')
        .replace(/\{\{Tags\}\}/g, record.Tags || '')
        .replace(/\{\{Description\}\}/g, record.Description || '')
        .replace(/\{\{Category\}\}/g, record.Category || '')
        .replace(/\{\{Priority\}\}/g, record.Priority || '')
        .replace(/\{\{CreatedTime\}\}/g, record.created_time || '')
        .replace(/\{\{LastEditedTime\}\}/g, record.last_edited_time || '');

      return content;
    } catch (error) {
      logger.error('❌ Failed to generate Markdown content:', error);
      throw error;
    }
  }

  /**
   * Generate filename for Markdown file
   * @param {string} commandName - Command name
   * @returns {string} Generated filename
   */
  generateMarkdownFilename(commandName) {
    // Clean the command name for filename
    const cleanName = commandName
      .replace(/[^a-zA-Z0-9\s-]/g, '') // Remove special characters
      .replace(/\s+/g, ' ') // Normalize spaces
      .trim();

    // Generate unique hash
    const hash = this.generateHash(commandName);
    
    return `${cleanName} ${hash}.md`;
  }

  /**
   * Generate unique hash for filename
   * @param {string} input - Input string
   * @returns {string} 32-character hash
   */
  generateHash(input) {
    let hash = 0;
    for (let i = 0; i < input.length; i++) {
      const char = input.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(16).padStart(8, '0') + 
           Date.now().toString(16).substring(0, 8);
  }

  /**
   * Generate index.json file content
   * @param {Array} markdownFiles - Array of markdown file info
   * @returns {string} JSON content
   */
  // generateIndexJson(markdownFiles) {
  //   try {
  //     const indexData = markdownFiles.map(file => ({
  //       filename: file.filename,
  //       title: file.record.Command,
  //     }));

  //     return JSON.stringify(indexData, null, 2);
  //   } catch (error) {
  //     logger.error('❌ Failed to generate index.json:', error);
  //     throw error;
  //   }
  // }

  /**
   * Validate record data
   * @param {Object} record - Record to validate
   * @returns {boolean} True if valid
   */
  validateRecord(record) {
    const requiredFields = ['Command', 'Cmd'];
    
    for (const field of requiredFields) {
      if (!record[field] || record[field].trim() === '') {
        logger.warn(`Record validation failed: missing ${field}`);
        return false;
      }
    }

    return true;
  }

  /**
   * Clean and normalize record data
   * @param {Object} record - Record to clean
   * @returns {Object} Cleaned record
   */
  cleanRecord(record) {
    const cleaned = { ...record };

    // Clean string fields
    const stringFields = ['Command', 'Cmd', 'Description', 'Category', 'Priority'];
    for (const field of stringFields) {
      if (cleaned[field]) {
        cleaned[field] = cleaned[field].trim();
      }
    }

    // Clean Tags field
    if (cleaned.Tags) {
      cleaned.Tags = cleaned.Tags
        .split(',')
        .map(tag => tag.trim())
        .filter(tag => tag.length > 0)
        .join(', ');
    }

    return cleaned;
  }

  /**
   * Get default Markdown template
   * @returns {string} Default template
   */
  getDefaultMarkdownTemplate() {
    return `# {{Command}}

## Command
\`\`\`bash
{{Cmd}}
\`\`\`

## Description
{{Description}}

## Tags
{{Tags}}

## Category
{{Category}}

## Priority
{{Priority}}

## Documentation Link
{{Page}}

## Metadata
- **Created:** {{CreatedTime}}
- **Last Updated:** {{LastEditedTime}}

---
*This file was automatically generated from Notion database.*`;
  }

  /**
   * Process all records and generate files
   * @param {Array} records - Raw records from Notion
   * @returns {Promise<Object>} Generated files and metadata
   */
  async processRecords(records) {
    try {
      logger.info(`🔄 Processing ${records.length} records`);

      // Clean and validate records
      const validRecords = records
        .map(record => this.cleanRecord(record))
        .filter(record => this.validateRecord(record));

      logger.info(`✅ ${validRecords.length} valid records after processing`);

      // Generate CSV
      const csvContent = await this.generateCSV(validRecords);
      const csvFilename = `${this.csvPrefix} ${this.generateHash('csv')}.csv`;

      // Generate Markdown files
      const markdownFiles = await this.generateMarkdownFiles(validRecords);

      // Generate index.json
      // const indexContent = this.generateIndexJson(markdownFiles);

      return {
        csv: {
          filename: csvFilename,
          content: csvContent,
        },
        markdownFiles: markdownFiles,
        // index: {
        //   filename: 'index.json',
        //   content: indexContent,
        // },
        recordsProcessed: validRecords.length,
        totalRecords: records.length,
      };
    } catch (error) {
      logger.error('❌ Failed to process records:', error);
      throw error;
    }
  }
}
