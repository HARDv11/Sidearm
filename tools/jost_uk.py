"""Adds the Ukrainian letters NV Jost lacks: І і Ї ї (the Latin I i Ï ï), Є є (Э э mirrored), Ґ ґ (Г г with an upturn)."""
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.reverseContourPen import ReverseContourPen
from fontTools.pens.boundsPen import BoundsPen

src, dst = sys.argv[1], sys.argv[2]
f = TTFont(src)
glyf, hmtx, cmap = f['glyf'], f['hmtx'], f.getBestCmap()
gs = f.getGlyphSet()
order = f.getGlyphOrder()

def add(name, glyph, adv, lsb):
    glyf[name] = glyph
    hmtx[name] = (adv, lsb)
    if name not in order: order.append(name)

def mirrored(srcname, name):
    adv = hmtx[srcname][0]
    pen = TTGlyphPen(gs)
    gs[srcname].draw(ReverseContourPen(TransformPen(pen, (-1, 0, 0, 1, adv, 0))))
    g = pen.glyph(); g.recalcBounds(glyf)
    add(name, g, adv, g.xMin)

def stem_width(srcname):
    # the vertical stem: the narrowest run of ink across the glyph at mid-height of its lower half
    bp = BoundsPen(gs); gs[srcname].draw(bp); x0, y0, x1, y1 = bp.bounds
    g = glyf[srcname]; coords, ends, _ = g.getCoordinates(glyf)
    xs = sorted(set(round(x) for x, y in coords))
    # Г/г: the stem is the leftmost vertical edge pair
    return xs[1] - xs[0], (x0, y0, x1, y1)

def upturn(srcname, name, h):
    t, (x0, y0, x1, y1) = stem_width(srcname)
    pen = TTGlyphPen(gs)
    gs[srcname].draw(pen)
    # a rectangle up from the right end of the top bar, as wide as the stem; clockwise like the outer contours
    pen.moveTo((x1 - t, y1 - 2)); pen.lineTo((x1 - t, y1 + h)); pen.lineTo((x1, y1 + h)); pen.lineTo((x1, y1 - 2)); pen.closePath()
    g = pen.glyph(); g.recalcBounds(glyf)
    add(name, g, hmtx[srcname][0], g.xMin)

mirrored('uni042D', 'uni0404')   # Є
mirrored('uni044D', 'uni0454')   # є
cap, xh = f['OS/2'].sCapHeight, f['OS/2'].sxHeight
upturn('uni0413', 'uni0490', round(cap * 0.2))  # Ґ
upturn('uni0433', 'uni0491', round(xh * 0.24))  # ґ
f.setGlyphOrder(order)
new = {0x0406: 'I', 0x0456: 'i', 0x0407: 'Idieresis', 0x0457: 'idieresis', 0x0404: 'uni0404', 0x0454: 'uni0454', 0x0490: 'uni0490', 0x0491: 'uni0491'}
for t in f['cmap'].tables:
    if t.isUnicode() or t.platformID == 3:
        for k, v in new.items(): t.cmap[k] = v
f['maxp'].numGlyphs = len(order)
f.save(dst)
print('ok', dst, len(order))
