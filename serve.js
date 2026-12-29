// Preview on your computer:  node serve.js   then open http://localhost:5500
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = process.env.PORT || 5500;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png' };

http.createServer((req, res) => {
  let name;
  try { name = decodeURIComponent(req.url.split('?')[0]); } catch { name = ''; }
  const file = path.join(__dirname, name === '/' ? 'index.html' : name);
  // Only serve known file types from inside this folder.
  const type = TYPES[path.extname(file)];
  if (!file.startsWith(__dirname + path.sep) || !type) return res.writeHead(404).end('Not found');
  fs.readFile(file, (err, data) => {
    if (err) return res.writeHead(404).end('Not found');
    res.writeHead(200, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-cache' }).end(data);
  });
}).listen(PORT, () => {
  console.log(`Menu:     http://localhost:${PORT}`);
  console.log(`QR codes: http://localhost:${PORT}/qr.html`);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const n of list) if (n.family === 'IPv4' && !n.internal) console.log(`Phone on same Wi-Fi: http://${n.address}:${PORT}`);
  }
});
