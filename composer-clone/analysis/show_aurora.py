import json
from pathlib import Path
plan = json.loads(Path(r"E:\Sky Cotl Music\analysis\instrument-file-plan.json").read_text(encoding="utf-8"))
# show Aurora plan
print(plan['Aurora'])
