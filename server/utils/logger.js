const winston = require('winston');
const config = require('../config/env');

const logger = winston.createLogger({
    level: config.isProd ? 'info' : 'debug',
    silent: config.isTest,
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({stack: true}),
        winston.format.json()
    ),
    transports: [
        new winston.transports.File( {filename: 'logs/error.log', level: 'error'}),
        new winston.transports.File({ filename: 'logs/combined.log'}),
    ]
});

//print readable logs in the terminal
if(!config.isProd) {
    logger.add(
        new winston.transports.Console({
            format: winston.format.combine(
                winston.format.colorize(),
                winston.format.printf(({ level, message, timestamp }) => `${timestamp} ${level}: ${message}`)
            ),
        })
    );
}

module.exports = logger;