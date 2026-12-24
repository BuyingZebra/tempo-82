'use strict';
// Every number the reference screen uses. LCD_SOURCES below says where each came from,
// and RESEARCH.md what was found, checked and not found.
const LCD_DATA={
  crystal:{ // E7, the 1974 watch mixture, at 25 C
    k11:11.7e-12,k22:6.8e-12,k33:17.8e-12, // stiffness, N
    parallel:19.5,across:5.2,              // response to voltage
    ne:[1.6933,.0078,.0028],no:[1.4994,.0070,.0004], // refraction, Cauchy
    viscosity:[[10,.422],[20,.224],[30,.126],[40,.074]], // C, Pa s
    flow:[-.0060,-.0812,-.0036,.0652,.0640,-.0208], // of 5CB, its main part; only the proportions are used
    gap:10e-6,twist:90,pretilt:2,celsius:25
  },
  thicknesses:[8,9,10,11,12], // the choices on the page, in µm
  drive:{volts:3,ways:1}, // one wire for each segment
  stack:{glass:.55,polarizer:.20,glassIndex:1.52,polarizerIndex:1.50}, // mm
  // Polarizer passing and blocking, reflector, and the eye's colour response.
  light:{
    nm:[400,420,440,460,480,500,520,540,560,580,600,620,640,660,680,700],
    pass:[.781937,.808958,.830141,.846462,.858722,.867546,.873389,.876555,.877209,.875385,.870987,.863788,.853413,.83933,.820831,.797031],
    block:[.050281,.047519,.043654,.038983,.03384,.028554,.02342,.018673,.014472,.010903,.007985,.005684,.003933,.002646,.00173,.001099],
    X:[.003514,.026076,.063991,.060978,.023153,.003112,.015683,.058588,.112347,.160228,.175364,.138143,.071973,.027138,.007781,.002359],
    Y:[.000098,.000943,.004921,.013848,.031168,.070498,.139547,.186302,.18605,.153643,.107046,.063476,.028642,.010128,.002838,.000853],
    Z:[.016723,.126356,.324783,.350461,.184379,.061535,.018461,.0047,.000937,.000295,.000133,.000033,.000004,0,0,0],
    reflector:.955,surface:.04,
    // Strength of the reflector's light against degrees away from the mirror direction.
    scatter:[[0,1],[5,.99],[10,.94],[15,.86],[20,.76],[25,.65],[30,.54],[35,.47],[40,.42],[45,.37],[50,.31],[55,.26],[60,.22],[90,0]]
  },
  // Speckle of the reflector: [size in mm, share] of its fine and coarse patches.
  grain:{perMm:64,layers:[[.013,.745],[.042,.255]],stretch:1.6,strength:.089,flecks:.085},
  // The scene as calculated, except for the grain, which we chose to soften. The lamp comes from the same side as the light on the app's buttons.
  scene:{angle:24,from:337,lamp:15,lampShare:.75,glassWidth:22,frame:.3,frameShade:1,grain:.35,grainSize:1,aim:1},
};
// Read off an auction photo of a real M159-5039. Its light, camera and editing are
// unknown, so this is a check on the result and nothing is adjusted to it.
const LCD_PHOTO={
  link:'https://www.ebth.com/items/11711461-1977-seiko-digital-lcd-stainless-steel-chronograph-quartz-wristwatch',
  contrast:17.8,ink:[.037,.056,.105],unlit:'about 1%, lost in the grain'
};
// kind: measured (read from a source), derived (worked out from one), assumed, or ours.
// A value known for the period but not for this watch is assumed, and says what it rests on.
const LCD_SOURCES=[
  ['Layers','polarizer, glass, crystal, glass, polarizer, matte reflector','measured','Kahaku museum survey of Japanese LCDs, fig. 2.58','https://sts.kahaku.go.jp/albums/abm.php?d=3277&f=abm00011055.pdf&n=092.pdf'],
  ['Crystal','E7','derived','Seiko used only cyanobiphenyls, E7’s family, for volume production of digital watches (Kawamoto, Proc. IEEE 2002). The history follows Suwa Seikosha, one of Seiko’s two makers, and which one made the M159 was not found. The exact mixture is unpublished, so E7, the best known, stands in','https://home.physics.leidenuniv.nl/~eliel/teaching/fmt/kawamoto-history_of_lcds-procieee-2002.pdf'],
  ['Crystal stiffness and response to voltage','11.7, 6.8, 17.8 pN; 19.5 and 5.2','measured','Quoted for E7 in arXiv 2003.09706. The response to voltage is at 20 °C, and the screen is at 25 °C','https://arxiv.org/abs/2003.09706'],
  ['Crystal refraction','Cauchy table at 25 °C','measured','Li and others, J. Appl. Phys. 97, 073501 (2005)',''],
  ['Crystal viscosity','0.168 Pa·s at 25 °C','derived','Fitted through Merck values at 10, 20, 30 and 40 °C',''],
  ['Flow of the liquid','the proportions of 5CB','derived','5CB is about half of E7. Its six flow values (Stewart, 2004) are scaled to E7’s own viscosity, because E7’s were not found. They give the same three figures as a 2025 paper that uses the same book','https://arxiv.org/abs/2508.14826'],
  ['Crystal thickness','10 µm','assumed','Seiko’s was not published. Sharp gives about 10 for this type of display (US 4,083,099, first filed 1975), and laboratory cells of 1979 were about 11. From 8 to 12 µm the darkening time more than doubles','https://patents.google.com/patent/US4083099A/en'],
  ['Lean of the molecules at the walls','2°','assumed','Seiko’s was not published. About 2° is what Raynes got by rubbing the glass, and he found about 25° unsuitable (Kawamoto, Proc. IEEE 2002)','https://home.physics.leidenuniv.nl/~eliel/teaching/fmt/kawamoto-history_of_lcds-procieee-2002.pdf'],
  ['Modelled on','Seiko M159 Quartz LC Chronograph, 1977','ours','A stopwatch of the right kind, with its technical guide','https://www.theseikoguy.com/movements/m159'],
  ['Voltage','3 V on, 0 V off, one wire for each segment','derived','Separate wires: Seiko M159 guide, 1977. The voltages are those given for watch displays wired this way (Kawamoto, Proc. IEEE 2002)','https://home.physics.leidenuniv.nl/~eliel/teaching/fmt/kawamoto-history_of_lcds-procieee-2002.pdf'],
  ['Shared wires','on and off voltage for 2 or 3 groups','measured','Formula as in the PCF8562 driver data sheet. Seiko made panels with 3 groups for calculators from 1975 (Kahaku survey, section 3)',''],
  ['Rear glass','0.55 mm','derived','Hitachi patent US 4,540,242, if its sheets are equal','https://patents.google.com/patent/US4540242A'],
  ['Rear polarizer','0.20 mm','derived','Same patent. Citizen gives about 0.15 mm','https://patents.google.com/patent/US4540242A'],
  ['Glass and film refraction','1.52 and 1.50','assumed','Ordinary glass and film',''],
  ['Polarizer colour and strength','Orient Display TP018','assumed','A modern neutral film. No 1980 spectrum was found, but the ink comes out close to the M159 photo','https://www.orientdisplay.com/wp-content/uploads/2022/10/TP.pdf'],
  ['See-through electrodes','not visible','measured','In the M159-5039 photo, unlit segments cannot be told from the background','https://www.ebth.com/items/11711461-1977-seiko-digital-lcd-stainless-steel-chronograph-quartz-wristwatch'],
  ['Reflector strength','95.5%','assumed','From the same modern film',''],
  ['Reflector aim','strongest in the mirror direction, half at about 32°','measured','Curve a, figs. 3 and 4 of US 4,106,859 (filed 1975): ground glass with metal. Which kind Seiko used is unknown, so the slider goes back to even scattering','https://patents.google.com/patent/US4106859A'],
  ['Reflector grain','9% uneven, mostly finer than 0.1 mm','measured','Size and strength from the M159-5039 photo, dust and uneven light left out, so it includes some camera noise. The pattern is our own','https://www.ebth.com/items/11711461-1977-seiko-digital-lcd-stainless-steel-chronograph-quartz-wristwatch'],
  ['Grain strength','35% of what was measured','ours','Softened by choice. At full strength it draws the eye away from the digits',''],
  ['Front reflection','4% of the room, lamp glare avoided','derived','Refraction of an untreated film',''],
  ['Size','22 mm wide','assumed','The M159 module is 27 mm wide and the frame covers its edge. On a small screen the same gap makes a larger shadow','https://www.theseikoguy.com/movements/m159'],
  ['Front glass','as thick as the rear','assumed','The Hitachi patent does not separate them',''],
  ['Frame','0.3 mm above the glass','assumed','No figure was found, so it is kept low',''],
  ['Shapes and layout','TEMPO-82','ours','What the screen shows is our choice',''],
  ['Lamp direction','337°, upper left','ours','As on the app’s buttons, whose shadows fall to the lower right',''],
  ['Light and exposure','lamp, room and overall brightness','ours','Brightness is set to match the app, as a camera would. Contrast is not touched','']
];
