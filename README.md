# CyberSec-Toolkit-Sync-Service

A Node.js service that automatically syncs cybersecurity tools and commands data from a Notion database to a GitHub repository. It fetches data from Notion, converts it to CSV and Markdown files, and pushes them to GitHub with proper version control for cybersecurity documentation.

## 🚀 Features

- **Automatic Sync**: Periodically syncs data from Notion to GitHub
- **Multiple Formats**: Generates CSV and Markdown files for cybersecurity tools
- **Error Handling**: Robust error handling and retry mechanisms with fast-forward conflict resolution
- **Logging**: Comprehensive logging with Winston
- **Docker Support**: Fully containerized with Docker and Docker Compose
- **Cleanup Options**: Automatically remove old files or files matching specific patterns

## 📋 Prerequisites

- Node.js 18+ 
- Docker (optional)
- Notion API key
- GitHub Personal Access Token
- Notion database with cybersecurity tools and commands

## 🛠️ Installation

### Option 1: Direct Installation

```bash
# Clone the repository
git clone <your-repo-url>
cd sync-service

# Install dependencies
npm install

# Copy environment file
cp env.example .env

# Edit environment variables
nano .env
```

### Option 2: Docker Installation

```bash
# Clone the repository
git clone <your-repo-url>
cd sync-service

# Copy environment file
cp env.example .env

# Edit environment variables
nano .env

# Build and run with Docker Compose
docker-compose up -d
```

## ⚙️ Configuration

### Environment Variables

Create a `.env` file based on `env.example`:

```bash
# Notion Configuration
NOTION_API_KEY=secret_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
NOTION_DATABASE_ID=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# GitHub Configuration
GITHUB_TOKEN=ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
GITHUB_REPO_OWNER=santic161
GITHUB_REPO_NAME=CyberSec-Toolkit
GITHUB_BRANCH=main

# Sync Configuration
SYNC_INTERVAL_MINUTES=60
DOCS_FOLDER_PATH=docs/
CSV_FILENAME_PREFIX=Tools CMD Database
MARKDOWN_TEMPLATE_PATH=./templates/markdown-template.md

# Logging Configuration
LOG_LEVEL=info
LOG_FILE_PATH=./logs/sync-service.log
```

### Notion Database Setup

Your Notion database should have the following properties for cybersecurity tools documentation:

- **Command** (Title): The command name or tool name
- **Cmd** (Rich Text): The actual command or tool usage
- **Page** (URL): Link to official documentation or resource
- **Tags** (Multi-select): Tags for categorization (e.g., recon, exploitation, post-exploitation)
- **Description** (Rich Text): Detailed description of the tool or command
- **Category** (Select): Category (e.g., Active Directory, Network Scanning, Privilege Escalation)
- **Priority** (Select): Priority level (High, Medium, Low)

### GitHub Repository Setup

1. Create a GitHub repository named `CyberSec-Toolkit`
2. Generate a Personal Access Token with `repo` permissions
3. Ensure the repository has the target branch (`main` by default)

## 🚀 Usage

### Development Mode

```bash
# Start in development mode with auto-reload
npm run dev
```

### Production Mode

```bash
# Start in production mode
npm start
```

### Docker Mode

```bash
# Build and run with Docker Compose
docker-compose up -d

# View logs
docker-compose logs -f

# Stop the service
docker-compose down
```

## 🧪 Testing

### Connection Test

```bash
# Test connections to Notion and GitHub APIs
npm run test:connection
```

### Dry Run

```bash
# Perform a dry run without uploading files
npm run dry-run
```

## 📁 Generated Files

The service generates the following files in your GitHub repository under the `docs/` folder:

### CSV File
- **Location**: `docs/Tools CMD Database [timestamp][hash].csv`
- **Content**: All cybersecurity tools and commands in CSV format with columns: Command, Cmd, Page, Tags, Description, Category, Priority

### Markdown Files
- **Location**: `docs/[Command Name] [timestamp][hash].md`
- **Content**: Individual documentation files for each cybersecurity tool or command
- **Template**: Uses `templates/markdown-template.md`

### Index File (Future Implementation)
- **Location**: `docs/index.json`
- **Content**: JSON index of all tools for easy searching and navigation

## 🔧 API Reference

### Services

#### NotionService
- `fetchAllRecords()`: Fetch all records from Notion database
- `extractPageProperties(page)`: Extract properties from a Notion page
- `processAllRecords()`: Process all records and extract properties
- `testConnection()`: Test connection to Notion API

#### GitHubService
- `uploadFile(filePath, content, commitMessage)`: Upload a single file
- `uploadMultipleFiles(files, commitMessage)`: Upload multiple files in one commit with fast-forward conflict resolution
- `deleteFile(filePath, commitMessage)`: Delete a file
- `deleteMultipleFiles(filePaths, commitMessage)`: Delete multiple files in one commit with fast-forward conflict resolution
- `cleanupDocsFolder(keepFiles, patterns)`: Clean up old files based on patterns or keep list
- `testConnection()`: Test connection to GitHub API

#### DataProcessor
- `generateCSV(records)`: Generate CSV content from records
- `generateMarkdownFiles(records)`: Generate Markdown files for each record
- `processRecords(records)`: Process all records and generate files

#### SyncManager
- `sync(options)`: Perform a complete sync operation with optional cleanup
- `syncWithCleanup(patterns)`: Sync with specific cleanup patterns
- `syncWithoutCleanup()`: Sync without cleanup (preserve existing files)
- `cleanupOnly(patterns)`: Clean up only without syncing new data
- `dryRun()`: Test sync without uploading files
- `getSyncStatus()`: Get sync status and statistics

## 🧹 Cleanup Options

The service can automatically clean up old files to prevent repository bloat:

1. **Pattern-based cleanup**: Remove files matching specific patterns (e.g., `*.csv`, `data-*.md`)
2. **Retention-based cleanup**: Keep only the newest files and remove older versions
3. **Selective cleanup**: Remove all files except specified ones

## 📊 Monitoring

### Logs

Logs are written to:
- **File**: `logs/sync-service.log` (configurable)
- **Console**: Development mode only
- **Format**: JSON with timestamps

### Metrics

The service tracks:
- Total sync operations
- Successful syncs
- Failed syncs
- Last sync time
- Records processed
- Files uploaded/deleted

## 🐛 Troubleshooting

### Common Issues

1. **Notion API Connection Failed**
   - Verify `NOTION_API_KEY` is correct
   - Check database permissions
   - Ensure database ID is correct

2. **GitHub API Connection Failed**
   - Verify `GITHUB_TOKEN` has correct permissions
   - Check repository name and owner
   - Ensure token hasn't expired

3. **Fast-forward Conflicts** (Fixed)
   - The service now automatically retries with updated branch references
   - No manual intervention required for this common Git issue

4. **No Records Found**
   - Verify database has data
   - Check property names match expected format
   - Review Notion database structure

5. **File Upload Failed**
   - Check GitHub repository permissions
   - Verify branch exists
   - Check file path permissions

### Debug Mode

Enable debug logging:
```bash
LOG_LEVEL=debug npm start
```

## 🔒 Security

### Docker Security
- Runs as non-root user (`notion-sync`)
- Minimal Alpine Linux base image
- No unnecessary packages installed

### Network Security
- Service runs in isolated container
- No external ports exposed by default

### Credential Security
- All credentials stored in environment variables
- No credentials in source code
- Token permissions limited to required scope only

## 📝 Development

### Project Structure

```
sync-service/
├── src/
│   ├── index.js              # Main application entry point
│   ├── services/
│   │   ├── notion.js         # Notion API service
│   │   ├── github.js         # GitHub API service with fast-forward conflict resolution
│   │   ├── dataProcessor.js  # Data processing service
│   │   └── syncManager.js    # Sync orchestration
│   └── utils/
│       └── logger.js         # Logging utility
├── templates/
│   └── markdown-template.md  # Markdown template
├── logs/                     # Log files (created at runtime)
├── scripts/
│   ├── setup.sh             # Setup script
│   └── test-connection.js   # Connection testing script
├── Dockerfile               # Docker configuration
├── docker-compose.yml      # Docker Compose configuration
├── package.json            # Node.js dependencies
├── env.example            # Environment variables template
└── README.md              # This file
```

### Adding New Features

1. **New Data Sources**: Extend `NotionService` or create new service
2. **New Output Formats**: Extend `DataProcessor` with new generators
3. **New Templates**: Add templates in `templates/` directory
4. **New Integrations**: Create new service classes following existing patterns

### Testing

```bash
# Run tests (when implemented)
npm test

# Run linting
npm run lint

# Test Docker build
npm run docker:build

# Test connections
npm run test:connection

# Dry run
npm run dry-run
```

## 📄 License

MIT License - see LICENSE file for details

---

**Note**: This service is designed to run continuously and automatically sync cybersecurity documentation. Monitor the logs and set up alerts for production deployments.