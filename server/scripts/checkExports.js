// server/scripts/checkExports.js
const files = [
  'routes/auth.routes',
  'routes/user.routes',
  'routes/project.routes',
  'routes/task.routes',
  'middleware/authenticate',
  'middleware/authorize',
  'middleware/validate',
  'controllers/project.controller',
  'controllers/task.controller',
  'controllers/user.controller',
  'validations/project.validation',
  'validations/task.validation',
];

for (const f of files) {
  try {
    const m = require(`../${f}`);
    const keys = typeof m === 'object' ? Object.keys(m).join(', ') || '(EMPTY!)' : '';
    console.log(`${f}: ${typeof m} ${keys}`);
  } catch (e) {
    console.log(`${f}: ERROR -> ${e.message}`);
  }
}
process.exit(0);