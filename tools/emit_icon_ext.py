import sys
from pathlib import Path

sys.path.insert(0, str(Path("scripts").resolve()))
import importlib.util

spec = importlib.util.spec_from_file_location("conv", "scripts/convert_icons_webp.py")
conv = importlib.util.module_from_spec(spec)
spec.loader.exec_module(conv)

dest = conv.write_icon_ext_module([d for d in conv.DEFAULT_DIRS if d.is_dir()])
print("wrote", dest)
