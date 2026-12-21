import json

with open('backend/exercisedb_data.json', 'r') as f:
    data = json.load(f)

# Find run exercises and show full details
for ex in data:
    name = ex.get('name', '')
    if name in ['run', 'run (equipment)']:
        print(f"ID: {ex.get('id')}")
        print(f"Name: {name}")
        print(f"Body Part: {ex.get('bodyPart')}")
        print(f"Equipment: {ex.get('equipment')}")
        print(f"Target: {ex.get('target')}")
        print(f"Difficulty: {ex.get('difficulty')}")
        print(f"Instructions: {ex.get('instructions')}")
        print(f"Similar Exercises: {ex.get('similarExercises')}")
        print(f"Category: {ex.get('category')}")
        print("---")
