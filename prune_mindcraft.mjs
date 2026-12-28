import fs from 'fs';
import path from 'path';

const root = process.cwd();
const dataDir = path.join(root, 'node_modules', 'minecraft-data', 'minecraft-data', 'data');

if (fs.existsSync(dataDir)) {
  const bedrockDir = path.join(dataDir, 'bedrock');
  if (fs.existsSync(bedrockDir)) {
    for (const entry of fs.readdirSync(bedrockDir)) {
      if (entry !== 'common') {
        fs.rmSync(path.join(bedrockDir, entry), { recursive: true, force: true });
      }
    }
  }
}

const tsDir = path.join(root, 'node_modules', 'typescript');
if (fs.existsSync(tsDir)) {
  fs.rmSync(tsDir, { recursive: true, force: true });
}

console.log('[prune_mindcraft] Pruned unused bedrock minecraft-data and typescript.');
