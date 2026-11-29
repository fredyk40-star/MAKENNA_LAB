/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs');

function fixJson(path) {
  const text = fs.readFileSync(path, 'utf8');
  let fixed = text.replace(/\/\/.*$/gm, '\n');
  fixed = fixed.replace(/,\n}/g, '\n}');
  const data = JSON.parse(fixed);
  return data;
}

const k1 = fixJson('docs/curriculum/extracted/kindergarten/kg1-curriculum.json');
const kg2 = fixJson('docs/curriculum/extracted/kindergarten/kg2-curriculum.json');
console.log('KG1: ' + k1.curriculum.length + ' entries valid');
console.log('KG2: ' + kg2.curriculum.length + ' entries valid');
