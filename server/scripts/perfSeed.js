// server/scripts/perfSeed.js
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const User = require('../models/User');
const Project = require('../models/Project');
const Task = require('../models/Task');

const PERF_DB = 'task-manager-perf';
const USERS = 50;
const PROJECTS = 200;
const TASKS = 20000;
const BATCH = 2000;

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const WORDS = ['Design', 'Review', 'Build', 'Test', 'Deploy', 'Plan', 'Fix', 'Write'];

(async () => {
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to run in production');
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not set');

  // autoIndex off: we build the indexes ourselves AFTER inserting, like a real migration
  await mongoose.connect(process.env.MONGO_URI, { dbName: PERF_DB, autoIndex: false });
  if (mongoose.connection.name !== PERF_DB) throw new Error('Wrong database, stopping');
  await mongoose.connection.dropDatabase(); // safe: it is the perf database (checked above)

  const users = await User.insertMany(
    Array.from({ length: USERS }, (_, i) => ({
      name: `User ${i}`,
      email: `user${i}@perf.test`,
      password: 'x'.repeat(20), // insertMany skips the hashing hook: fine for fake data
      role: i === 0 ? 'admin' : i < 10 ? 'manager' : 'member',
    }))
  );

  const projects = await Project.insertMany(
    Array.from({ length: PROJECTS }, (_, i) => ({
      name: `Project ${i} ${pick(WORDS)}`,
      owner: pick(users)._id,
      members: [pick(users)._id, pick(users)._id, pick(users)._id],
    }))
  );

  for (let i = 0; i < TASKS; i += BATCH) {
    const docs = [];
    for (let j = i; j < Math.min(i + BATCH, TASKS); j += 1) {
      const p = pick(projects);
      docs.push({
        title: `${pick(WORDS)} task ${j}`,
        project: p._id,
        assignee: Math.random() < 0.8 ? pick([p.owner, ...p.members]) : null,
        status: pick(['todo', 'in_progress', 'done']),
        priority: pick(['low', 'medium', 'high']),
        dueDate: new Date(Date.now() + Math.floor(Math.random() * 60) * 86400000),
      });
    }
    await Task.insertMany(docs);
    console.log(`tasks: ${Math.min(i + BATCH, TASKS)} / ${TASKS}`);
  }

  await Promise.all([User.syncIndexes(), Project.syncIndexes(), Task.syncIndexes()]);
  console.log(`Done: ${USERS} users, ${PROJECTS} projects, ${TASKS} tasks in "${PERF_DB}"`);
  await mongoose.disconnect();
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});