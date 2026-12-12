#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

/**
 * Generate a synthetic CSV file for testing CSVee streaming & paged IndexedDB storage.
 * Usage: node scripts/generate-synthetic-csv.mjs [rowCount] [outputPath]
 */
const rowCount = Number(process.argv[2] || 25000);
const outputPath = path.resolve(process.argv[3] || `synthetic-${rowCount}.csv`);

const regions = ['North America', 'Europe', 'Asia Pacific', 'Latin America'];
const categories = ['Workstation', 'Monitor', 'Audio', 'Accessory', 'Networking'];
const statuses = ['Delivered', 'Shipped', 'Processing', 'Pending'];

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
const stream = fs.createWriteStream(outputPath, { encoding: 'utf8' });

stream.write('Row Key,Order ID,Region,Category,Amount ($),Status\n');

const CHUNK_SIZE = 5000;
let written = 0;

function writeBatch() {
  let ok = true;
  while (written < rowCount && ok) {
    let chunk = '';
    const limit = Math.min(written + CHUNK_SIZE, rowCount);
    for (let i = written; i < limit; i++) {
      const idx = i + 1;
      const region = regions[i % regions.length];
      const category = categories[i % categories.length];
      const status = statuses[i % statuses.length];
      const amount = ((i * 37) % 4500) + 49;
      chunk += `ROW-${idx},ORD-${100000 + idx},${region},${category},${amount},${status}\n`;
    }
    written = limit;
    ok = stream.write(chunk);
  }
  if (written < rowCount) {
    stream.once('drain', writeBatch);
  } else {
    stream.end();
  }
}

stream.on('finish', () => {
  const stats = fs.statSync(outputPath);
  const mb = (stats.size / (1024 * 1024)).toFixed(2);
  console.log(`Generated ${rowCount.toLocaleString()} rows (${mb} MB) -> ${outputPath}`);
});

writeBatch();
