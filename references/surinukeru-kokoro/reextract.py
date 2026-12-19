"""Re-extract note events from saved network outputs at different thresholds to
gauge confidence and reduce false positives."""
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
z = np.load(HERE / "transcription_raw_outputs.npz")
out = {k: z[k] for k in z.files}
print({k: v.shape for k, v in out.items()})

from piano_transcription_inference.utilities import RegressionPostProcessor

probs_onset = out["reg_onset_output"]
probs_frame = out["frame_output"]

for ot in (0.2, 0.3, 0.4, 0.5, 0.6):
    pp = RegressionPostProcessor(100, classes_num=88, onset_threshold=ot, offset_threshold=0.3,
                                 frame_threshold=0.1, pedal_offset_threshold=0.2)
    d = {k: v.copy() for k, v in out.items() if not k.startswith("reg_pedal") and not k.startswith("pedal_frame")}
    arr, _ = pp.output_dict_to_note_pedal_arrays(d)
    ev = arr
    print(f"onset_thr={ot}: {len(ev)} notes")
