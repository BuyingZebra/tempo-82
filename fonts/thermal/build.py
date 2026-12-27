# GPL-2.0-or-later with GNU Font Embedding Exception
# Adapted 2026-12-27 from https://github.com/mike42/thermal-sans-mono/releases/tag/v0.2
# ASCII subset, plain zero and web outlines. Run with Python, shapely and fonttools here.
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
import re
from shapely.geometry import box
from shapely.ops import unary_union
source=open('ascii.bdf').read()
glyphs={'.notdef':TTGlyphPen(None).glyph()}
mapping={}
for record in source.split('STARTCHAR ')[1:]:
    code=int(re.search(r'ENCODING (\d+)',record)[1])
    name=mapping[code]='uni%04X'%code
    pen=TTGlyphPen(None)
    cells=[]
    for y,row in enumerate(record.split('BITMAP')[1].split('ENDCHAR')[0].split()):
        bits=format(int(row,16),'016b')[:12]
        if code==48 and 5<=y<=15:
            bits='110000001100'
        for run in re.finditer('1+',bits):
            l,r=run.span()
            top=20-y
            cells.append(box(l*50,(top-1)*50,r*50,top*50))
    # Join printer dots and soften the corners for high-density screens.
    shape=unary_union(cells).buffer(29).buffer(-54).buffer(26).simplify(4)
    for poly in getattr(shape,'geoms',[shape]):
        if poly.is_empty:continue
        for ring in [poly.exterior,*poly.interiors]:
            points=[(round(x),round(y)) for x,y in ring.coords]
            pen.moveTo(points[0])
            for point in points[1:-1]:pen.lineTo(point)
            pen.closePath()
    glyphs[name]=pen.glyph()
fb=FontBuilder(1200,isTTF=True)
fb.setupGlyphOrder(list(glyphs))
fb.setupCharacterMap(mapping)
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics({n:(600,getattr(g,'xMin',0)) for n,g in glyphs.items()})
fb.setupHorizontalHeader(ascent=1000,descent=-200)
fb.setupNameTable({'familyName':'Tempo Thermal','styleName':'Regular','fullName':'Tempo Thermal Regular','psName':'TempoThermal-Regular','copyright':source.split('COPYRIGHT "')[1].split('"')[0]})
fb.setupOS2(sTypoAscender=1000,sTypoDescender=-200,usWinAscent=1000,usWinDescent=200)
fb.setupPost()
fb.font.flavor='woff'
fb.save('../../thermal.woff')
