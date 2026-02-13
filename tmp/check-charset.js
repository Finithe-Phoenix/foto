import fs from 'fs';
const text = fs.readFileSync('tests/api/release-frequency.test.js', 'utf8');
const bad = [];
for (let i = 0; i < text.length; i++) {
  const c = text.charCodeAt(i);
  if ((c < 9) || (c > 126 && c !== 10 && c !== 13 && c !== 9)) {
    bad.push({ i, c, ch: text[i], hex: c.toString(16) });
    if (bad.length > 200) break;
  }
}
console.log('bad count', bad.length);
console.log(bad.slice(0, 80));