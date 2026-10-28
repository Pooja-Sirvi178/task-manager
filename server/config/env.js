require('dotenv').config()
const Joi = require('joi');

// Validate env variables once at startup. If something is missing, fail immediately
// with a clear message instead of crashing randomly later.
const schema = Joi.object(
    {
        NODE_ENV: Joi.string().valid('development', 'test', 'production').default('developement'),
        PORT: Joi.number().default(5000),
        MONGO_URI: Joi.string().required(),
        JWT_ACCESS_SECRET: Joi.string().min(16).required(),
        JWT_REFRESH_SECRET: Joi.string().min(16).required(),
        JWT_ACCESS_EXPIRES: Joi.string().default('15m'),
        JWT_REFRESH_EXPIRES: Joi.string().default('7d'),
        CLIENT_URL : Joi.string().default('http://localhost:5173'),
    }
).unknown(true);

const {value, error} = schema.validate(process.env, {abortEarly: false});

if(error) {
    console.error('Invalid environment configuration: ');
    error.details.forEach((d) => console.error(' -', d.message));
    process.exit(1);
}

module.exports = {
    env: value.NODE_ENV,
    isProd: value.NODE_ENV === 'production',
    isTest: value.NODE_ENV === 'test',
    port: value.PORT,
    mongoUri: value.MONGO_URI,
    clientUrl : value.CLIENT_URL,
    jwt: {
    accessSecret: value.JWT_ACCESS_SECRET,
    refreshSecret: value.JWT_REFRESH_SECRET,
    accessExpires: value.JWT_ACCESS_EXPIRES,
    refreshExpires: value.JWT_REFRESH_EXPIRES,
  },
};