# Use official Node.js runtime as base image
FROM node:18-alpine

# Set working directory
WORKDIR /app

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S cybersec-sync -u 1001

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production && npm cache clean --force

# Copy application code
COPY src/ ./src/
COPY templates/ ./templates/
COPY scripts/ ./scripts/

# Create logs directory and set permissions
RUN mkdir -p logs && \
    chown -R cybersec-sync:nodejs /app

# Switch to non-root user
USER cybersec-sync

# Set environment variables
ENV NODE_ENV=production
ENV LOG_LEVEL=info

# Expose port (if needed for future web interface)
# EXPOSE 3000

# Start the application
CMD ["npm", "start"]