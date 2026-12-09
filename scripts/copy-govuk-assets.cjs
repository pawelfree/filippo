const { copyFileSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');

const destination = join(process.cwd(), 'dist', 'browser');
mkdirSync(destination, { recursive: true });
copyFileSync(
  join(process.cwd(), 'node_modules', 'govuk-frontend', 'dist', 'govuk', 'govuk-frontend.min.js'),
  join(destination, 'govuk-frontend.min.js'),
);
