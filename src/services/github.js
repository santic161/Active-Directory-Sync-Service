/**
 * GitHub Service
 * 
 * Handles all interactions with GitHub API including:
 * - File uploads and updates
 * - Repository management
 * - Branch operations
 * - Commit management
 */

import { Octokit } from '@octokit/rest';
import { logger } from '../utils/logger.js';

export class GitHubService {
  constructor() {
    this.octokit = new Octokit({
      auth: process.env.GITHUB_TOKEN,
    });

    this.repoOwner = process.env.GITHUB_REPO_OWNER;
    this.repoName = process.env.GITHUB_REPO_NAME;
    this.branch = process.env.GITHUB_BRANCH || 'main';
    this.docsFolderPath = process.env.DOCS_FOLDER_PATH || 'docs/';
  }

  /**
   * List all files in a directory
   * @param {string} path - Directory path (e.g., 'docs/')
   * @returns {Promise<Array>} Array of file objects with path and sha
   */
  async listFiles(path = '') {
    try {
      logger.info(`📂 Listing files in: ${path || 'root'}`);

      const response = await this.octokit.repos.getContent({
        owner: this.repoOwner,
        repo: this.repoName,
        path: path,
        ref: this.branch,
      });

      // Handle both single file and directory responses
      const files = Array.isArray(response.data) ? response.data : [response.data];

      // Filter only files (not directories) and return relevant info
      const fileList = files
        .filter(item => item.type === 'file')
        .map(file => ({
          path: file.path,
          sha: file.sha,
          name: file.name,
          size: file.size,
        }));

      logger.info(`📋 Found ${fileList.length} files in ${path}`);
      return fileList;
    } catch (error) {
      if (error.status === 404) {
        logger.info(`📂 Directory ${path} does not exist or is empty`);
        return [];
      }
      logger.error(`❌ Failed to list files in ${path}:`, error);
      throw error;
    }
  }

  /**
   * Delete multiple files in a single commit (fixed: include mode and type)
   * @param {Array} filePaths - Array of file paths to delete
   * @param {string} commitMessage - Commit message
   * @returns {Promise<Object>} GitHub API response
   */
  async deleteMultipleFiles(filePaths, commitMessage) {
    try {
      if (!Array.isArray(filePaths) || filePaths.length === 0) {
        logger.info('📝 No files to delete');
        return { success: true, deletedCount: 0 };
      }

      logger.info(`🗑️ Deleting ${filePaths.length} files in batch`);

      // Resolve SHAs for existing files (skip missing)
      const fileInfoPromises = filePaths.map(async (filePath) => {
        try {
          const response = await this.octokit.repos.getContent({
            owner: this.repoOwner,
            repo: this.repoName,
            path: filePath,
            ref: this.branch,
          });
          return {
            path: filePath,
            sha: response.data.sha,
          };
        } catch (error) {
          if (error.status === 404) {
            logger.warn(`⚠️ File not found (already deleted?): ${filePath}`);
            return null;
          }
          throw error;
        }
      });

      const fileInfos = (await Promise.all(fileInfoPromises)).filter(info => info !== null);

      if (fileInfos.length === 0) {
        logger.info('📝 No valid files to delete');
        return { success: true, deletedCount: 0 };
      }

      // Get the latest commit SHA for the branch
      const { data: refData } = await this.octokit.git.getRef({
        owner: this.repoOwner,
        repo: this.repoName,
        ref: `heads/${this.branch}`,
      });
      const latestCommitSha = refData.object.sha;

      // Get the latest commit tree
      const { data: commitData } = await this.octokit.git.getCommit({
        owner: this.repoOwner,
        repo: this.repoName,
        commit_sha: latestCommitSha,
      });
      const baseTreeSha = commitData.tree.sha;

      // Create tree entries for deletion — include mode and type
      const tree = fileInfos.map(file => ({
        path: file.path,
        mode: '100644',   // required: file mode
        type: 'blob',     // required: blob (file)
        sha: null         // null sha signals deletion
      }));

      // Try creating a tree and commit (batch delete)
      try {
        const { data: treeData } = await this.octokit.git.createTree({
          owner: this.repoOwner,
          repo: this.repoName,
          base_tree: baseTreeSha,
          tree: tree,
        });

        const { data: commitResponse } = await this.octokit.git.createCommit({
          owner: this.repoOwner,
          repo: this.repoName,
          message: commitMessage,
          tree: treeData.sha,
          parents: [latestCommitSha],
        });

        // Update branch reference with retry mechanism to handle "not a fast forward" errors
        let retryCount = 0;
        const maxRetries = 3;
        
        while (retryCount < maxRetries) {
          try {
            await this.octokit.git.updateRef({
              owner: this.repoOwner,
              repo: this.repoName,
              ref: `heads/${this.branch}`,
              sha: commitResponse.sha,
            });
            logger.info(`✅ Successfully deleted ${fileInfos.length} files (batch commit)`);
            return {
              success: true,
              deletedCount: fileInfos.length,
              commit: commitResponse
            };
          } catch (updateError) {
            if (updateError.status === 422 && updateError.message.includes('Update is not a fast forward') && retryCount < maxRetries - 1) {
              logger.warn(`⚠️ Fast-forward conflict detected, retrying... (${retryCount + 1}/${maxRetries})`);
              retryCount++;
              
              // Wait a bit before retry
              await new Promise(resolve => setTimeout(resolve, 1000 * retryCount));
              
              // Refresh the latest commit SHA
              const { data: newRefData } = await this.octokit.git.getRef({
                owner: this.repoOwner,
                repo: this.repoName,
                ref: `heads/${this.branch}`,
              });
              
              const newLatestCommitSha = newRefData.object.sha;
              
              // Create a new commit with the updated parent
              const { data: newCommitResponse } = await this.octokit.git.createCommit({
                owner: this.repoOwner,
                repo: this.repoName,
                message: commitMessage,
                tree: treeData.sha,
                parents: [newLatestCommitSha],
              });
              
              commitResponse.sha = newCommitResponse.sha;
            } else {
              throw updateError;
            }
          }
        }
      } catch (treeErr) {
        // If batch tree creation fails (unexpected), fallback to deleting files individually
        logger.warn('⚠️ Batch delete via git.createTree failed, falling back to per-file deletes:', treeErr);

        let deleted = 0;
        for (const file of fileInfos) {
          try {
            // Need the file's current sha to delete via repos.deleteFile
            await this.octokit.repos.deleteFile({
              owner: this.repoOwner,
              repo: this.repoName,
              path: file.path,
              message: `${commitMessage} (fallback delete)`,
              sha: file.sha,
              branch: this.branch,
            });
            deleted++;
          } catch (perr) {
            logger.error(`❌ Failed to delete file ${file.path} in fallback:`, perr);
          }
        }

        if (deleted > 0) {
          logger.info(`✅ Fallback completed: deleted ${deleted} files individually`);
          return { success: true, deletedCount: deleted };
        } else {
          throw treeErr; // rethrow original tree error if fallback didn't remove anything
        }
      }
    } catch (error) {
      logger.error('❌ Failed to delete multiple files:', error);
      throw error;
    }
  }

  /**
   * Clean up files in docs folder based on patterns
   * @param {Array} keepFiles - Array of filenames to keep
   * @param {Array} patterns - Array of patterns to match for deletion (optional)
   * @returns {Promise<Object>} Cleanup result
   */
  async cleanupDocsFolder(keepFiles = [], patterns = []) {
    try {
      logger.info('🧹 Cleaning up docs folder...');

      const allFiles = await this.listFiles(this.docsFolderPath.replace(/\/$/, ''));

      if (allFiles.length === 0) {
        logger.info('📝 Docs folder is empty, nothing to clean');
        return { success: true, deletedCount: 0 };
      }

      let filesToDelete = [];

      if (patterns.length > 0) {
        filesToDelete = allFiles.filter(file => {
          return patterns.some(pattern => {
            const regexPattern = pattern
              .replace(/\./g, '\\.')
              .replace(/\*/g, '.*')
              .replace(/\?/g, '.');
            const regex = new RegExp(`^${regexPattern}$`, 'i');
            return regex.test(file.name);
          });
        });
      } else {
        filesToDelete = allFiles.filter(file => !keepFiles.includes(file.name));
      }

      if (filesToDelete.length === 0) {
        logger.info('📝 No files need to be deleted');
        return { success: true, deletedCount: 0 };
      }

      const filePaths = filesToDelete.map(file => file.path);
      const commitMessage = `🧹 Cleanup: Remove ${filesToDelete.length} old files from docs`;

      const result = await this.deleteMultipleFiles(filePaths, commitMessage);

      logger.info(`✅ Cleanup completed: ${result.deletedCount} files deleted`);
      return result;
    } catch (error) {
      logger.error('❌ Cleanup failed:', error);
      throw error;
    }
  }


  /**
   * Upload or update a file in the repository
   * @param {string} filePath - Path to the file in the repository
   * @param {string} content - File content
   * @param {string} commitMessage - Commit message
   * @returns {Promise<Object>} GitHub API response
   */
  async uploadFile(filePath, content, commitMessage) {
    try {
      logger.info(`📤 Uploading file: ${filePath}`);

      // Check if file exists
      let sha = null;
      try {
        const existingFile = await this.octokit.repos.getContent({
          owner: this.repoOwner,
          repo: this.repoName,
          path: filePath,
          ref: this.branch,
        });
        sha = existingFile.data.sha;
        logger.debug(`File exists, updating with SHA: ${sha}`);
      } catch (error) {
        if (error.status !== 404) {
          throw error;
        }
        logger.debug('File does not exist, creating new file');
      }

      // Upload or update file
      const response = await this.octokit.repos.createOrUpdateFileContents({
        owner: this.repoOwner,
        repo: this.repoName,
        path: filePath,
        message: commitMessage,
        content: Buffer.from(content).toString('base64'),
        sha: sha,
        branch: this.branch,
      });

      logger.info(`✅ File ${filePath} uploaded successfully`);
      return response.data;
    } catch (error) {
      logger.error(`❌ Failed to upload file ${filePath}:`, error);
      throw error;
    }
  }

  /**
   * Upload multiple files in a single commit
   * @param {Array} files - Array of {path, content} objects
   * @param {string} commitMessage - Commit message
   * @returns {Promise<Object>} GitHub API response
   */
  async uploadMultipleFiles(files, commitMessage) {
    try {
      logger.info(`📤 Uploading ${files.length} files in batch`);

      // Get the latest commit SHA
      const { data: refData } = await this.octokit.git.getRef({
        owner: this.repoOwner,
        repo: this.repoName,
        ref: `heads/${this.branch}`,
      });

      const latestCommitSha = refData.object.sha;

      // Get the latest commit tree
      const { data: commitData } = await this.octokit.git.getCommit({
        owner: this.repoOwner,
        repo: this.repoName,
        commit_sha: latestCommitSha,
      });

      const baseTreeSha = commitData.tree.sha;

      // Create tree with new files
      const tree = files.map(file => ({
        path: file.path,
        mode: '100644',
        type: 'blob',
        content: file.content,
      }));

      const { data: treeData } = await this.octokit.git.createTree({
        owner: this.repoOwner,
        repo: this.repoName,
        base_tree: baseTreeSha,
        tree: tree,
      });

      // Create commit
      const { data: commitResponse } = await this.octokit.git.createCommit({
        owner: this.repoOwner,
        repo: this.repoName,
        message: commitMessage,
        tree: treeData.sha,
        parents: [latestCommitSha],
      });

      // Update branch reference with retry mechanism to handle "not a fast forward" errors
      let retryCount = 0;
      const maxRetries = 3;
      
      while (retryCount < maxRetries) {
        try {
          await this.octokit.git.updateRef({
            owner: this.repoOwner,
            repo: this.repoName,
            ref: `heads/${this.branch}`,
            sha: commitResponse.sha,
          });
          logger.info(`✅ Successfully uploaded ${files.length} files`);
          return commitResponse;
        } catch (updateError) {
          if (updateError.status === 422 && updateError.message.includes('Update is not a fast forward') && retryCount < maxRetries - 1) {
            logger.warn(`⚠️ Fast-forward conflict detected, retrying... (${retryCount + 1}/${maxRetries})`);
            retryCount++;
            
            // Wait a bit before retry
            await new Promise(resolve => setTimeout(resolve, 1000 * retryCount));
            
            // Refresh the latest commit SHA
            const { data: newRefData } = await this.octokit.git.getRef({
              owner: this.repoOwner,
              repo: this.repoName,
              ref: `heads/${this.branch}`,
            });
            
            const newLatestCommitSha = newRefData.object.sha;
            
            // Create a new commit with the updated parent
            const { data: newCommitResponse } = await this.octokit.git.createCommit({
              owner: this.repoOwner,
              repo: this.repoName,
              message: commitMessage,
              tree: treeData.sha,
              parents: [newLatestCommitSha],
            });
            
            commitResponse.sha = newCommitResponse.sha;
          } else {
            throw updateError;
          }
        }
      }
    } catch (error) {
      logger.error('❌ Failed to upload multiple files:', error);
      throw error;
    }
  }

  /**
   * Delete a file from the repository
   * @param {string} filePath - Path to the file to delete
   * @param {string} commitMessage - Commit message
   * @returns {Promise<Object>} GitHub API response
   */
  async deleteFile(filePath, commitMessage) {
    try {
      logger.info(`🗑️ Deleting file: ${filePath}`);

      const existingFile = await this.octokit.repos.getContent({
        owner: this.repoOwner,
        repo: this.repoName,
        path: filePath,
        ref: this.branch,
      });

      const response = await this.octokit.repos.deleteFile({
        owner: this.repoOwner,
        repo: this.repoName,
        path: filePath,
        message: commitMessage,
        sha: existingFile.data.sha,
        branch: this.branch,
      });

      logger.info(`✅ File ${filePath} deleted successfully`);
      return response.data;
    } catch (error) {
      logger.error(`❌ Failed to delete file ${filePath}:`, error);
      throw error;
    }
  }

  /**
   * Get repository information
   * @returns {Promise<Object>} Repository information
   */
  async getRepositoryInfo() {
    try {
      const response = await this.octokit.repos.get({
        owner: this.repoOwner,
        repo: this.repoName,
      });

      return {
        name: response.data.name,
        fullName: response.data.full_name,
        description: response.data.description,
        defaultBranch: response.data.default_branch,
        lastUpdated: response.data.updated_at,
        cloneUrl: response.data.clone_url,
      };
    } catch (error) {
      logger.error('❌ Failed to get repository info:', error);
      throw error;
    }
  }

  /**
   * Test connection to GitHub API
   * @returns {Promise<boolean>} True if connection is successful
   */
  async testConnection() {
    try {
      await this.octokit.users.getAuthenticated();
      logger.info('✅ GitHub API connection successful');
      return true;
    } catch (error) {
      logger.error('❌ GitHub API connection failed:', error);
      return false;
    }
  }

  /**
   * Get the full path for a file in the docs folder
   * @param {string} filename - Filename
   * @returns {string} Full path
   */
  getDocsFilePath(filename) {
    return `${this.docsFolderPath}/${filename}`;
  }

  /**
   * Generate a unique filename with timestamp
   * @param {string} baseName - Base filename
   * @param {string} extension - File extension
   * @returns {string} Unique filename
   */
  generateUniqueFilename(baseName, extension) {
    const timestamp = Date.now().toString(36);
    const hash = Math.random().toString(36).substring(2, 8);
    return `${baseName} ${timestamp}${hash}.${extension}`;
  }
}
