import json

with open('backend/exercisedb_data.json', 'r') as f:
    data = json.load(f)

print("Running exercises:")
for ex in data:
    name = ex.get('name', '')
    if 'run' in name.lower():
        print(f"  {ex.get('id')}: {name}")
        print(f"    bodyPart: {ex.get('bodyPart')}")
        print(f"    equipment: {ex.get('equipment')}")
        print(f"    target: {ex.get('target')}")
        print()
