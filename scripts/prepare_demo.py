"""Assemble the lossless original MP4 before serving the static site."""
from pathlib import Path
from hashlib import sha256

root = Path(__file__).resolve().parents[1]
parts = root / "media" / "hyderabad"
target = root / "public" / "ParkEase-Hyderabad.mp4"
data = b"".join((parts / f"part{i:02d}").read_bytes() for i in range(9))
if sha256(data).hexdigest() != "b76a3533dd6aeb1f8e81af730640ae548ed98db8cebcc1f5491e64d728695418":
    raise SystemExit("Hyderabad demo failed integrity check")
target.write_bytes(data)
print(f"Verified {target.name} ({len(data)} bytes)")
