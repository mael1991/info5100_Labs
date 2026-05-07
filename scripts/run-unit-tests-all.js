const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const servicesDir = path.resolve(__dirname, '..', 'services');

function getServiceDirs() {
  if (!fs.existsSync(servicesDir)) return [];
  return fs
    .readdirSync(servicesDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => path.join(servicesDir, d.name));
}

function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function hasRealTestScript(pkgJson) {
  const testScript = pkgJson && pkgJson.scripts && pkgJson.scripts.test;
  if (!testScript || typeof testScript !== 'string') return false;
  return !testScript.includes('no test specified');
}

function run() {
  const serviceDirs = getServiceDirs();
  const runnable = [];

  for (const dir of serviceDirs) {
    const pkgPath = path.join(dir, 'package.json');
    if (!fs.existsSync(pkgPath)) continue;
    const pkg = readJson(pkgPath);
    if (pkg && hasRealTestScript(pkg)) {
      runnable.push(dir);
    }
  }

  if (runnable.length === 0) {
    console.log('No runnable service unit tests found.');
    return;
  }

  let failed = false;

  for (const servicePath of runnable) {
    const rel = path.relative(path.resolve(__dirname, '..'), servicePath).replace(/\\/g, '/');
    console.log(`\n==> Running unit tests in ${rel}`);
    try {
      execSync('npm test', {
        cwd: servicePath,
        stdio: 'inherit',
      });
    } catch (err) {
      failed = true;
      console.error(`Unit tests failed in ${rel}`);
    }
  }

  if (failed) {
    process.exit(1);
  }
}

run();
