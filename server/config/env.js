require('dotenv').config({ quiet: true });
const Joi = require('joi');

const schema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().default(5000),
  MONGO_URI: Joi.string().required(),
  JWT_ACCESS_SECRET: Joi.string().min(16).required(),
  JWT_REFRESH_SECRET: Joi.string().min(16).required(),
  JWT_ACCESS_EXPIRES: Joi.string().default('15m'),
  JWT_REFRESH_EXPIRES: Joi.string().default('7d'),
  // One origin, or several separated by commas
  CLIENT_URL: Joi.string().default('http://localhost:5173'),
  // How many proxies sit in front of the app (0 = none). Needed for correct client IPs.
  TRUST_PROXY: Joi.number().integer().min(0).default(0),
    ENABLE_DOCS: Joi.boolean().default(false),
}).unknown(true);

const { value, error } = schema.validate(process.env, { abortEarly: false });
const problems = error ? error.details.map((d) => d.message) : [];

// Stricter rules for production only
if (value && value.NODE_ENV === 'production') {
  const access = String(value.JWT_ACCESS_SECRET || '');
  const refresh = String(value.JWT_REFRESH_SECRET || '');
  if (access === refresh) problems.push('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different');
  [['JWT_ACCESS_SECRET', access], ['JWT_REFRESH_SECRET', refresh]].forEach(([name, secret]) => {
    if (secret.length < 32 || /change_me|paste_a/i.test(secret)) {
      problems.push(`${name} is too weak for production (use 32+ random characters)`);
    }
  });
}

if (problems.length) {
  console.error('Invalid environment configuration:');
  problems.forEach((p) => console.error(' -', p));
  process.exit(1);
}

module.exports = {
  env: value.NODE_ENV,
  isProd: value.NODE_ENV === 'production',
  isTest: value.NODE_ENV === 'test',
  port: value.PORT,
  mongoUri: value.MONGO_URI,
  clientOrigins: value.CLIENT_URL.split(',').map((s) => s.trim()).filter(Boolean),
  trustProxy: value.TRUST_PROXY,
  enableDocs: value.ENABLE_DOCS,
  jwt: {
    accessSecret: value.JWT_ACCESS_SECRET,
    refreshSecret: value.JWT_REFRESH_SECRET,
    accessExpires: value.JWT_ACCESS_EXPIRES,
    refreshExpires: value.JWT_REFRESH_EXPIRES,
  },
};