import json

with open('docs/curriculum/extracted/kindergarten/kg1-curriculum.json') as f:
    kg1 = json.load(f)
with open('docs/curriculum/extracted/kindergarten/kg2-curriculum.json') as f:
    kg2 = json.load(f)

five_cs = {
    "Communication": [],
    "Collaboration": [],
    "Critical Thinking": [],
    "Creativity": [],
    "Citizenship": [],
}

kg1_entries = kg1['curriculum']
for entry in kg1_entries:
    competencies = entry.get('coreCompetencies', [])
    for cc in five_cs:
        if cc in competencies or any(cc.lower() in c.lower() for c in competencies):
            five_cs[cc].append(entry['id'])

kg2_entries = kg2['curriculum']
for entry in kg2_entries:
    competencies = entry.get('coreCompetencies', [])
    for cc in five_cs:
        if cc in competencies or any(cc.lower() in c.lower() for c in competencies):
            five_cs[cc].append(entry['id'])

print("5Cs mapping:")
for cc, entries in five_cs.items():
    print(f"  {cc}: {len(entries)} entries")
    for e in entries[:4]:
        print(f"    - {e}")
