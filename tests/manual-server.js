// Run the HTTP checks against an isolated copy, using the OS to assign a port.
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(__dirname, 'manual-'));
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
for (const name of ['server.js', 'config.js', 'lib', 'routes', 'public', 'data/db.json']) {
  fs.cpSync(path.join(root, name), path.join(dir, name), { recursive: true });
}

const app = require(path.join(dir, 'server.js'));
const server = app.listen(0, '127.0.0.1', () => {
  const port = String(server.address().port);
  console.log('Test copy on port ' + port);
  const bash = process.argv[2] === 'bash';
  const child = spawn(bash ? 'bash' : 'powershell.exe',
    bash ? ['verify-manual.sh', port] : ['-NoProfile', '-File', 'verify-manual.ps1', port],
    { cwd: __dirname, stdio: 'inherit', windowsHide: true });
  child.on('error', err => console.error(err.message));
  child.on('close', code => {
    process.exitCode = code ?? 1;
    server.close();
  });
});
