// server/tests/docs.test.js
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const YAML = require('yaml');
const app = require('../app');

const specPath = path.join(__dirname, '..', 'docs', 'openapi.yaml');
const spec = YAML.parse(fs.readFileSync(specPath, 'utf8'));
const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

// Every { $ref: '#/...' } found anywhere in the document
const collectRefs = (node, found = []) => {
  if (Array.isArray(node)) {
    node.forEach((child) => collectRefs(child, found));
  } else if (node && typeof node === 'object') {
    Object.entries(node).forEach(([key, value]) => {
      if (key === '$ref' && typeof value === 'string') found.push(value);
      else collectRefs(value, found);
    });
  }
  return found;
};

// '#/components/schemas/User' -> the object it points to (or undefined if it does not exist)
const resolveRef = (ref) =>
  ref
    .replace(/^#\//, '')
    .split('/')
    .reduce((node, part) => (node == null ? undefined : node[part.replace(/~1/g, '/').replace(/~0/g, '~')]), spec);

const deref = (node) => (node && node.$ref ? resolveRef(node.$ref) : node);

describe('API documentation', () => {
  it('is an OpenAPI 3 document with the basics', () => {
    expect(spec.openapi).toMatch(/^3\./);
    expect(spec.info.title).toBeTruthy();
    expect(Object.keys(spec.paths).length).toBeGreaterThan(0);
  });

  it('has no broken $ref links', () => {
    const broken = collectRefs(spec).filter((ref) => resolveRef(ref) === undefined);
    expect(broken).toEqual([]);
  });

  it('describes every operation completely', () => {
    const problems = [];
    Object.entries(spec.paths).forEach(([route, item]) => {
      const shared = (item.parameters || []).map(deref);
      METHODS.filter((m) => item[m]).forEach((m) => {
        const op = item[m];
        const label = `${m.toUpperCase()} ${route}`;
        const params = [...shared, ...(op.parameters || []).map(deref)];

        (route.match(/\{[^}]+\}/g) || [])
          .map((token) => token.slice(1, -1))
          .forEach((name) => {
            if (!params.some((p) => p && p.in === 'path' && p.name === name)) {
              problems.push(`${label}: path parameter "${name}" is not defined`);
            }
          });
        if (!op.responses || Object.keys(op.responses).length === 0) problems.push(`${label}: no responses`);
        if (!op.summary) problems.push(`${label}: no summary`);
      });
    });
    expect(problems).toEqual([]);
  });

  it('is served at /api/docs', async () => {
    const res = await request(app).get('/api/docs/');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/html/);
  });

  // The documentation must never describe a route that does not exist
  const operations = Object.entries(spec.paths).flatMap(([route, item]) =>
    METHODS.filter((m) => item[m]).map((m) => [m.toUpperCase(), route])
  );

  it.each(operations)('%s %s exists in the code', async (method, route) => {
    const url = `/api/v1${route.replace(/\{[^}]+\}/g, '507f1f77bcf86cd799439011')}`;
    const req = request(app)[method.toLowerCase()](url);
    const res = await (method === 'GET' ? req : req.send({}));
    expect(res.body.message || '').not.toMatch(/^Route not found/);
  });
});