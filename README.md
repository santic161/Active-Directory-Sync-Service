# Notion to GitHub Sync Service

A Node.js service that automatically syncs data from a Notion database to a GitHub repository. It fetches data from Notion, converts it to CSV and Markdown files, and pushes them to GitHub with proper version control.

## 🚀 Features

- **Automatic Sync**: Periodically syncs data from Notion to GitHub
- **Multiple Formats**: Generates CSV and Markdown files
- **Error Handling**: Robust error handling and retry mechanisms
- **Logging**: Comprehensive logging with Winston
- **Docker Support**: Fully containerized with Docker and Docker Compose

## 📋 Prerequisites

- Node.js 18+ 
- Docker (optional)
- Notion API key
- GitHub Personal Access Token
- Notion database with specific properties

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
GITHUB_REPO_NAME=Active-Directory-CheatSheet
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

Your Notion database should have the following properties:

- **Command** (Title): The command name
- **Cmd** (Rich Text): The actual command
- **Page** (URL): Link to documentation
- **Tags** (Multi-select): Tags for categorization
- **Description** (Rich Text): Optional description
- **Category** (Select): Optional category
- **Priority** (Select): Optional priority

### GitHub Repository Setup

1. Create a GitHub repository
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

## 📁 Generated Files

The service generates the following files in your GitHub repository:

### CSV File
- **Location**: `docs/Tools CMD Database [hash].csv`
- **Content**: All commands in CSV format with columns: Command, Cmd, Page, Tags

### Markdown Files
- **Location**: `docs/[Command Name] [hash].md`
- **Content**: Individual documentation files for each command
- **Template**: Uses `templates/markdown-template.md`

## 🔧 API Reference

### Services

#### NotionService
- `fetchAllRecords()`: Fetch all records from Notion database
- `extractPageProperties(page)`: Extract properties from a Notion page
- `processAllRecords()`: Process all records and extract properties
- `testConnection()`: Test connection to Notion API

#### GitHubService
- `uploadFile(filePath, content, commitMessage)`: Upload a single file
- `uploadMultipleFiles(files, commitMessage)`: Upload multiple files in one commit
- `deleteFile(filePath, commitMessage)`: Delete a file
- `testConnection()`: Test connection to GitHub API

#### DataProcessor
- `generateCSV(records)`: Generate CSV content from records
- `generateMarkdownFiles(records)`: Generate Markdown files for each record
- `processRecords(records)`: Process all records and generate files

#### SyncManager
- `sync()`: Perform a complete sync operation
- `dryRun()`: Test sync without uploading files
- `getSyncStatus()`: Get sync status and statistics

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

3. **No Records Found**
   - Verify database has data
   - Check property names match expected format
   - Review Notion database structure

4. **File Upload Failed**
   - Check GitHub repository permissions
   - Verify branch exists
   - Check file path permissions

### Debug Mode

Enable debug logging:
```bash
LOG_LEVEL=debug npm start
```

### Dry Run

Test without uploading:
```bash
# Add dry run functionality to your script
node -e "
import('./src/services/syncManager.js').then(async ({ SyncManager }) => {
  const manager = new SyncManager(notionService, githubService, dataProcessor);
  const result = await manager.dryRun();
  console.log(JSON.stringify(result, null, 2));
});
"
```

## 🔒 Security

### Docker Security
- Runs as non-root user (`notion-sync`)
- Minimal Alpine Linux base image
- No unnecessary packages installed

### Network Security
- Service runs in isolated container
- No external ports exposed by default

## 📝 Development

### Project Structure

```
sync-service/
├── src/
│   ├── index.js              # Main application entry point
│   ├── services/
│   │   ├── notion.js         # Notion API service
│   │   ├── github.js         # GitHub API service
│   │   ├── dataProcessor.js  # Data processing service
│   │   └── syncManager.js    # Sync orchestration
│   └── utils/
│       └── logger.js         # Logging utility
├── templates/
│   └── markdown-template.md  # Markdown template
├── logs/                     # Log files (created at runtime)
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
```

## 📄 License

MIT License - see LICENSE file for details

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📞 Support

For issues and questions:
- Create an issue in the GitHub repository
- Check the logs for error details
- Review the troubleshooting section

---

**Note**: This service is designed to run continuously and automatically sync data. Monitor the logs and set up alerts for production deployments.
