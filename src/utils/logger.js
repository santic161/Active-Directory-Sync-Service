/**
 * Logger Utility
 * 
 * Centralized logging configuration using Winston
 * Provides structured logging with different levels and outputs
 */

import winston from 'winston';
import fs from 'fs-extra';
import path from 'path';

// Ensure logs directory exists
const logDir = path.dirname(process.env.LOG_FILE_PATH || './logs/sync-service.log');
fs.ensureDirSync(logDir);

// Define log format
const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss',
  }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
  winston.format.prettyPrint()
);

// Define console format for development
const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({
    format: 'HH:mm:ss',
  }),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    let logMessage = `${timestamp} [${level}]: ${message}`;
    
    if (Object.keys(meta).length > 0) {
      logMessage += ` ${JSON.stringify(meta, null, 2)}`;
    }
    
    return logMessage;
  })
);

// Create logger instance
export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: logFormat,
  defaultMeta: {
    service: 'cybersec-toolkit-sync',
    version: '1.0.0',
  },
  transports: [
    // File transport
    new winston.transports.File({
      filename: process.env.LOG_FILE_PATH || './logs/sync-service.log',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
      tailable: true,
    }),
    
    // Console transport (only in development or when explicitly enabled)
    new winston.transports.Console({
      format: consoleFormat,
      silent: process.env.NODE_ENV === 'production' && !process.env.ENABLE_CONSOLE_LOGS,
    }),
  ],
  
  // Handle uncaught exceptions
  exceptionHandlers: [
    new winston.transports.File({
      filename: './logs/exceptions.log',
    }),
  ],
  
  // Handle unhandled promise rejections
  rejectionHandlers: [
    new winston.transports.File({
      filename: './logs/rejections.log',
    }),
  ],
});

// Add request ID to logs if available
logger.add(new winston.transports.Console({
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.colorize(),
    winston.format.simple()
  ),
}));

// Export logger instance
export default logger;