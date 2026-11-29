import json
import re

files = [
    'docs/curriculum/extracted/kindergarten/kg1-curriculum.json',
    'docs/curriculum/extracted/kindergarten/kg2-curriculum.json',
]

for path in files:
    with open(path, 'r', encoding='utf-8') as f:
        text = f.read()
    # Remove // comment lines
    text = re.sub(r'//.*\n', '\n', text)
    # Remove trailing commas before }
    text = re.sub(r',(\s*\})', r'\1', text)
    data = json.loads(text)
    print(path + ': ' + str(len(data['curriculum'])) + ' entries valid')
