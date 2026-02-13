import fs from 'fs';
const text = fs.readFileSync('tests/api/release-frequency.test.js', 'utf8');
const idxs = [21626,21627,33163,33164,34499,34500,42030,42031];
let line = 1, col = 1;
const idxSet = new Set(idxs);
for (let i = 0; i < text.length; i++) {
  if (idxSet.has(i)) {
    const around = text.slice(Math.max(0, i - 20), Math.min(text.length, i + 20));
    console.log('idx', i, 'line', line, 'col', col, 'around', JSON.stringify(around));
  }
  if (text[i] === '\n') {
    line++;
    col = 1;
  } else {
    col++;
  }
}