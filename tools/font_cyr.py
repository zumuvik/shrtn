from fontTools.ttLib import TTFont
import sys

for f in sys.argv[1:]:
    t = TTFont(f)
    cmap = set(t.getBestCmap())
    cyr = [c for c in cmap if 0x400 <= c <= 0x44F]
    print(f, 'glyphs:', len(cmap), 'cyrillic:', len(cyr))
