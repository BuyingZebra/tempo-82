"""Turns the grain from scene.mjs into ../grain.png. python3 grain.py <file>"""
import sys
from pathlib import Path
from PIL import Image
raw=Path(sys.argv[1]).read_bytes();n=int(len(raw)**.5)
# 340 pixels are as fine as an iPhone can show, and 32 greys are as many as can be told apart.
tile=Image.frombytes('L',(n,n),raw).resize((340,340),Image.LANCZOS).point(lambda v:round(v/4)*4)
tile.save(Path(__file__).parent.parent/'grain.png',optimize=True)
