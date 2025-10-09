# Deployment Guide

This guide covers different deployment options for the Notion to GitHub Sync Service.

## 🚀 Quick Start

### 1. Prerequisites

- Node.js 18+ or Docker
- Notion API key
- GitHub Personal Access Token
- Notion database with required properties

### 2. Setup

```bash
# Clone and setup
git clone <your-repo>
cd sync-service
npm run setup

# Edit configuration
nano .env
```

### 3. Test Connection

```bash
npm run test:connection
```

### 4. Deploy

Choose one of the deployment options below.

## 🐳 Docker Deployment (Recommended)

### Single Container

```bash
# Build image
docker build -t notion-github-sync .

# Run container
docker run -d \
  --name notion-github-sync \
  --env-file .env \
  --restart unless-stopped \
  -v $(pwd)/logs:/app/logs \
  notion-github-sync
```

### Docker Compose

```bash
# Start service
docker-compose up -d

# View logs
docker-compose logs -f

# Stop service
docker-compose down
```

### Docker Compose with Custom Environment

```yaml
# docker-compose.prod.yml
version: '3.8'
services:
  notion-github-sync:
    image: your-registry/notion-github-sync:latest
    container_name: notion-github-sync-prod
    restart: unless-stopped
    environment:
      - NODE_ENV=production
      - LOG_LEVEL=info
      - SYNC_INTERVAL_MINUTES=30
    env_file:
      - .env.production
    volumes:
      - ./logs:/app/logs
    healthcheck:
      test: ["CMD", "node", "-e", "console.log('OK')"]
      interval: 30s
      timeout: 10s
      retries: 3
```


## 🖥️ VPS/Server Deployment

### Using PM2 (Process Manager)

```bash
# Install PM2 globally
npm install -g pm2

# Start application
pm2 start src/index.js --name "notion-github-sync"

# Save PM2 configuration
pm2 save

# Setup PM2 startup script
pm2 startup

# Monitor
pm2 monit
```

### Using Systemd

1. **Create service file**:
```ini
# /etc/systemd/system/notion-github-sync.service
[Unit]
Description=Notion to GitHub Sync Service
After=network.target

[Service]
Type=simple
User=notion-sync
WorkingDirectory=/opt/notion-github-sync
ExecStart=/usr/bin/node src/index.js
Restart=always
RestartSec=10
Environment=NODE_ENV=production
EnvironmentFile=/opt/notion-github-sync/.env

[Install]
WantedBy=multi-user.target
```

2. **Enable and start service**:
```bash
sudo systemctl daemon-reload
sudo systemctl enable notion-github-sync
sudo systemctl start notion-github-sync
sudo systemctl status notion-github-sync
```

## 🔧 Configuration Management

### Environment Variables

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `NOTION_API_KEY` | Notion API key | Yes | - |
| `NOTION_DATABASE_ID` | Notion database ID | Yes | - |
| `GITHUB_TOKEN` | GitHub personal access token | Yes | - |
| `GITHUB_REPO_OWNER` | GitHub repository owner | Yes | - |
| `GITHUB_REPO_NAME` | GitHub repository name | Yes | - |
| `GITHUB_BRANCH` | Target branch | No | `main` |
| `SYNC_INTERVAL_MINUTES` | Sync interval in minutes | No | `60` |
| `DOCS_FOLDER_PATH` | Target folder path | No | `docs/documentation` |
| `LOG_LEVEL` | Logging level | No | `info` |

### Secrets Management

#### AWS Systems Manager Parameter Store
```bash
# Store secrets
aws ssm put-parameter \
  --name "/notion-github-sync/notion-api-key" \
  --value "your-notion-key" \
  --type "SecureString"

aws ssm put-parameter \
  --name "/notion-github-sync/github-token" \
  --value "your-github-token" \
  --type "SecureString"
```

#### HashiCorp Vault
```bash
# Store secrets
vault kv put secret/notion-github-sync \
  notion_api_key="your-notion-key" \
  github_token="your-github-token"
```

## 📊 Monitoring and Logging

### Health Checks

The service includes built-in health checks:

```bash
# Check if service is running
curl -f http://localhost:3000/health || exit 1

# Docker health check
docker inspect --format='{{.State.Health.Status}}' notion-github-sync
```

### Log Monitoring

```bash
# View logs
tail -f logs/sync-service.log

# Docker logs
docker logs -f notion-github-sync

# PM2 logs
pm2 logs notion-github-sync
```

### Metrics Collection

For production deployments, consider adding:

- **Prometheus**: Metrics collection
- **Grafana**: Metrics visualization
- **ELK Stack**: Log aggregation
- **Sentry**: Error tracking

## 🔒 Security Considerations

### Container Security

```dockerfile
# Use non-root user
USER notion-sync

# Scan for vulnerabilities
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock \
  aquasec/trivy image notion-github-sync:latest
```

### Network Security

- Use private networks when possible
- Implement proper firewall rules
- Use TLS for external communications
- Rotate credentials regularly

### Access Control

- Use least privilege principle
- Implement proper IAM roles
- Use service accounts for cloud deployments
- Monitor access logs

## 🚨 Troubleshooting

### Common Issues

1. **Service won't start**
   - Check environment variables
   - Verify API credentials
   - Check logs for errors

2. **Sync failures**
   - Test connections manually
   - Check API rate limits
   - Verify repository permissions

3. **High resource usage**
   - Adjust sync interval
   - Optimize data processing
   - Monitor memory usage

### Debug Mode

```bash
# Enable debug logging
LOG_LEVEL=debug npm start

# Docker debug
docker run -it --env-file .env \
  -e LOG_LEVEL=debug \
  notion-github-sync
```

### Recovery Procedures

1. **Service Recovery**:
```bash
# Restart service
pm2 restart notion-github-sync

# Docker restart
docker restart notion-github-sync
```

2. **Data Recovery**:
- Check GitHub repository for latest commits
- Verify Notion database integrity
- Run manual sync if needed

## 📈 Scaling

### Horizontal Scaling

For high-volume scenarios:

1. **Multiple Instances**:
```yaml
# docker-compose.scale.yml
version: '3.8'
services:
  notion-github-sync:
    image: notion-github-sync:latest
    deploy:
      replicas: 3
      update_config:
        parallelism: 1
        delay: 10s
```

2. **Load Balancing**:
- Use reverse proxy (nginx, traefik)
- Implement queue system (Redis, RabbitMQ)
- Use message brokers for coordination

### Vertical Scaling

- Increase CPU/memory allocation
- Optimize data processing algorithms
- Use caching for frequently accessed data

---

For additional support, refer to the main README.md or create an issue in the repository.
