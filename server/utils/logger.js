// server/utils/logger.js
const winston = require('winston');
const config = require('../config/env');

const base = winston.format.combine(winston.format.timestamp(), winston.format.errors({ stack: true }));
const json = winston.format.combine(base, winston.format.json());
const readable = winston.format.combine(
  base,
  winston.format.colorize(),
  winston.format.printf(({ level, message, timestamp }) => `${timestamp} ${level}: ${message}`)
);

// Production: JSON lines on stdout, which Docker and Render collect for you.
// Development: readable lines, plus files in logs/.
const transports = [new winston.transports.Console({ format: config.isProd ? json : readable })];

if (!config.isProd && !config.isTest) {
  transports.push(
    new winston.transports.File({ filename: 'logs/error.log', level: 'error', format: json }),
    new winston.transports.File({ filename: 'logs/combined.log', format: json })
  );
}

module.exports = winston.createLogger({
  level: config.isProd ? 'http' : 'debug', // 'http' keeps the request lines from morgan
  silent: config.isTest,
  transports,
});