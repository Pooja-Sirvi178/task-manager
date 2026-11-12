// server/tests/helpers/db.js
const mongoose = require('mongoose');
const config = require('../../config/env');

// Load every model, so mongoose.models always knows all of them
['User', 'Project', 'Task', 'Comment', 'ActivityLog'].forEach((name) => require(`../../models/${name}`));

exports.connect = async () => {
  try {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
  } catch (err) {
    throw new Error(`Cannot connect to the test database (${err.message}). Is MongoDB running?`);
  }

  // Safety check BEFORE anything is deleted
  const name = mongoose.connection.name;
  if (!name.toLowerCase().includes('test')) {
    await mongoose.disconnect();
    throw new Error(`Refusing to run tests on database "${name}": its name must contain "test".`);
  }

  // Make sure indexes (like the unique email) exist before the first test
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
};

// clear()                      -> empties everything
// clear(['Task', 'Project'])   -> empties only these collections
exports.clear = async (modelNames) => {
  const names = modelNames || Object.keys(mongoose.models);
  await Promise.all(
    names.map((name) => {
      const Model = mongoose.models[name];
      if (!Model) throw new Error(`db.clear(): unknown model "${name}". Known: ${Object.keys(mongoose.models).join(', ')}`);
      return Model.deleteMany({});
    })
  );
};

exports.disconnect = () => mongoose.disconnect();