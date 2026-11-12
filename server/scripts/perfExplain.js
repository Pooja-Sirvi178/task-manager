// server/scripts/perfExplain.js
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const Project = require('../models/Project');
const Task = require('../models/Task');

const PERF_DB = 'task-manager-perf';
const SORT = { createdAt: -1, _id: 1 }; // the sort our services use

// Lists the plan stages in order, e.g. "LIMIT > FETCH > IXSCAN"
const stages = (plan) =>
  [...new Set([...JSON.stringify(plan).matchAll(/"stage":"([A-Z_]+)"/g)].map((m) => m[1]))].join(' > ');

const run = async (makeQuery, forceScan) => {
  let query = makeQuery();
  if (forceScan) query = query.hint({ $natural: 1 });
  const ex = await query.explain('executionStats');
  const s = ex.executionStats;
  return {
    plan: stages(ex.queryPlanner.winningPlan),
    docs: s.totalDocsExamined,
    keys: s.totalKeysExamined,
    ms: s.executionTimeMillis,
  };
};

(async () => {
  await mongoose.connect(process.env.MONGO_URI, { dbName: PERF_DB, autoIndex: false });

  const project = await Project.findOne();
  if (!project) throw new Error('No data yet. Run: npm run perf:seed');
  const uid = project.owner;
  const owned = await Project.distinct('_id', { owner: uid, deletedAt: null });

  const cases = [
    ['Tasks of one project, newest first',
      () => Task.find({ project: project._id, deletedAt: null }).sort(SORT).limit(10)],
    ['My todo tasks (assignee + status)',
      () => Task.find({ assignee: uid, deletedAt: null, status: 'todo' }).sort(SORT).limit(10)],
    ['Visible tasks for a manager ($or)',
      () => Task.find({ deletedAt: null, $or: [{ project: { $in: owned } }, { assignee: uid }] }).sort(SORT).limit(10)],
    ['Visible projects for a user ($or)',
      () => Project.find({ deletedAt: null, $or: [{ owner: uid }, { members: uid }] }).sort(SORT).limit(10)],
    ['Title search (regex)',
      () => Task.find({ deletedAt: null, title: { $regex: 'design', $options: 'i' } }).sort(SORT).limit(10)],
  ];

  const rows = [];
  const plans = [];
  for (const [name, make] of cases) {
    const planner = await run(make, false);
    const scan = await run(make, true);
    rows.push({
      query: name,
      'docs examined': planner.docs,
      'keys examined': planner.keys,
      'ms': planner.ms,
      'docs (forced scan)': scan.docs,
      'ms (forced scan)': scan.ms,
    });
    plans.push(`${name}\n   planner: ${planner.plan}\n   forced : ${scan.plan}`);
  }

  console.table(rows);
  console.log(plans.join('\n'));
  await mongoose.disconnect();
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});