import json
import re

# Fix KG1 JSON
with open('docs/curriculum/extracted/kindergarten/kg1-curriculum.json', 'r', encoding='utf-8') as f:
    text = f.read()
text = re.sub(r'//.*\n', '\n', text)
text = re.sub(r',(\s*\})', r'\1', text)
data = json.loads(text)
print('KG1: ' + str(len(data['curriculum'])) + ' entries valid')

# Fix KG2 JSON
with open('docs/curriculum/extracted/kindergarten/kg2-curriculum.json', 'r', encoding='utf-8') as f:
    text = f.read()
text = re.sub(r'//.*\n', '\n', text)
text = re.sub(r',(\s*\})', r'\1', text)
data = json.loads(text)
print('KG2: ' + str(len(data['curriculum'])) + ' entries valid')
