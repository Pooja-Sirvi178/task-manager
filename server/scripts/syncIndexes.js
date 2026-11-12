// server/scripts/syncIndexes.js
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');

const models = ['User', 'Project', 'Task', 'Comment', 'ActivityLog'].map((n) => require(`../models/${n}`));

(async () => {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not set');
  await mongoose.connect(process.env.MONGO_URI, { autoIndex: false });

  for (const Model of models) {
    const dropped = await Model.syncIndexes();
    const current = (await Model.collection.indexes()).map((i) => i.name);
    console.log(`${Model.modelName}\n  dropped: ${dropped.join(', ') || '-'}\n  now:     ${current.join(', ')}`);
  }
  await mongoose.disconnect();
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});