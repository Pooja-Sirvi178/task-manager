// server/scripts/checkTestDb.js
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');

const uri = process.env.MONGO_URI_TEST || 'mongodb://localhost:27017/task-manager-test';
console.log('Trying database:', uri.replace(/\/\/.*@/, '//***@')); // hides the password
console.log('mongoose:', require('mongoose/package.json').version, '| mongodb driver:', require('mongodb/package.json').version);

mongoose
  .connect(uri, { serverSelectionTimeoutMS: 5000 })
  .then(async () => {
    const info = await mongoose.connection.db.admin().serverInfo();
    console.log('Connected to:', mongoose.connection.name, '| server version:', info.version);
    await mongoose.disconnect();
  })
  .catch((err) => {
    console.error('FAILED:', err.message);
    process.exit(1);
  });