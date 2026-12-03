# Cockpit traced from Lexus UK press photo T_12831 (CT 200h 2018, RHD, driver's seat).
# Drawn in the photo's own pixel space (1344x896) and mapped to the 1440x900 board with
# X = 1.0714*x, Y = 26 + 1.0714*y  (26 px left at the top for the headliner).
S = 1.0714
TY = 26
G = f'<g transform="translate(0 {TY}) scale({S})">'

def bx(x): return round(S * x)
def by(y): return round(TY + S * y)

SVG_OPEN = '<svg viewBox="0 0 1440 900" width="1440" height="900" style="position: absolute; inset: 0; pointer-events: none" aria-hidden="true">'

def back_svg(p_color='#6f6d80'):
    return SVG_OPEN + '''
<defs>
<linearGradient id="c2dashTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26252b"/><stop offset="1" stop-color="#141418"/></linearGradient>
<linearGradient id="c2dash" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#18181c"/><stop offset="1" stop-color="#070708"/></linearGradient>
<linearGradient id="c2pillar" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#403d48"/><stop offset="1" stop-color="#1b1a20"/></linearGradient>
<linearGradient id="c2silver" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5d6168"/><stop offset="0.55" stop-color="#b9bdc3"/><stop offset="1" stop-color="#6f737a"/></linearGradient>
<linearGradient id="c2red" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a141b"/><stop offset="1" stop-color="#3e080c"/></linearGradient>
<linearGradient id="c2door" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16161a"/><stop offset="1" stop-color="#08080a"/></linearGradient>
<linearGradient id="c2mirror" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e4e5e8"/><stop offset="1" stop-color="#9da0a6"/></linearGradient>
<linearGradient id="c2cons" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1c21"/><stop offset="1" stop-color="#0a0a0c"/></linearGradient>
</defs>
<path d="M0 0 H1440 V24 Q720 36 0 24 Z" fill="#0b0a0c"/>
<path d="M0 24 Q720 36 1440 24" fill="none" stroke="#1d1c21" stroke-width="2"/>
<rect x="258" y="0" width="16" height="16" rx="3" fill="#141418"/>
''' + G + f'''
<!-- door mirror on the window's front-lower corner (white car) -->
<path d="M1040 332 L1102 300 L1112 388 L1046 372 Z" fill="#0d0d10"/>
<path d="M1095 382 Q1098 300 1150 248 Q1172 228 1212 226 L1344 228 L1344 388 Q1250 394 1176 380 Q1120 374 1095 382 Z" fill="url(#c2mirror)"/>
<path d="M1166 250 Q1182 239 1216 239 L1344 241 L1344 373 Q1250 380 1186 368 Q1160 332 1166 250 Z" fill="#0c1222"/>
<path d="M1176 300 L1344 292 M1180 330 L1344 326" stroke="#ff2e88" stroke-width="2" opacity="0.35"/>
<path d="M1190 352 L1344 350" stroke="#ffc21a" stroke-width="2" opacity="0.3"/>
<circle cx="1240" cy="312" r="4" fill="#fff4d0" opacity="0.8"/><circle cx="1262" cy="314" r="4" fill="#fff4d0" opacity="0.8"/>
<!-- A-pillar: wide at the roof, narrowing to the dash corner -->
<path d="M995 0 Q955 160 918 300 L990 334 Q1035 170 1085 0 Z" fill="url(#c2pillar)"/>
<path d="M995 0 Q955 160 918 300" fill="none" stroke="#6a5a78" stroke-width="3" opacity="0.8"/><path d="M1060 0 Q1016 170 975 326" fill="none" stroke="#24222a" stroke-width="2"/>
<path d="M1085 0 L1114 0 Q1064 190 1042 362 L1016 354 Q1038 180 1085 0 Z" fill="#050506"/>
<!-- dash: top surface and face -->
<path d="M0 283 L918 292 L992 334 L1032 366 L1032 896 L0 896 Z" fill="url(#c2dash)"/>
<path d="M0 283 L918 292 L990 333 L700 340 L0 346 Z" fill="url(#c2dashTop)"/>
<path d="M0 283 L918 292 L992 334" fill="none" stroke="#33323a" stroke-width="2"/>
<path d="M30 300 L250 300 M560 302 L880 304" stroke="#0c0c0e" stroke-width="5" stroke-linecap="round"/>
<!-- screen hood -->
<path d="M160 344 Q168 304 226 300 L506 296 Q526 300 530 340 Z" fill="#08080a"/>
<path d="M160 344 L530 340" stroke="#2a2a31" stroke-width="3"/>
<!-- centre vents, hazard -->
<rect x="138" y="352" width="320" height="68" rx="12" fill="#111115" stroke="#26262c" stroke-width="2"/>
<rect x="166" y="364" width="116" height="46" rx="4" fill="#060607" stroke="#5d6168" stroke-width="1.5"/>
<rect x="316" y="364" width="116" height="46" rx="4" fill="#060607" stroke="#5d6168" stroke-width="1.5"/>
<g stroke="#2b2b32" stroke-width="3.5"><path d="M170 374 H278 M170 385 H278 M170 396 H278 M320 374 H428 M320 385 H428 M320 396 H428"/></g>
<rect x="208" y="380" width="44" height="11" rx="3" fill="#33333b"/><rect x="356" y="380" width="44" height="11" rx="3" fill="#33333b"/>
<rect x="288" y="366" width="24" height="40" rx="4" fill="#1a1a1f" stroke="#3a3a42"/>
<path d="M300 377 L308 393 L292 393 Z" fill="none" stroke="#ff3b3b" stroke-width="2"/>
<rect x="148" y="372" width="11" height="28" rx="4" fill="#24242a"/><rect x="438" y="372" width="11" height="28" rx="4" fill="#24242a"/>
<!-- cluster binnacle -->
<path d="M520 470 L524 362 Q560 302 704 298 Q862 302 904 362 L900 470 Z" fill="#0b0b0e"/>
<path d="M524 362 Q560 302 704 298 Q862 302 904 362" fill="none" stroke="#2a2930" stroke-width="3"/>
<!-- POWER button beside the cluster hood -->
<path d="M458 350 Q470 340 500 342 L524 362 L520 440 L462 436 Z" fill="#0e0e11"/>
<circle cx="489" cy="384" r="19" fill="#0b0c10" stroke="url(#c2silver)" stroke-width="4"/>
<circle cx="489" cy="384" r="14" fill="none" stroke="#3aa0ff" stroke-width="2"/>
<text x="489" y="382" text-anchor="middle" font-family="Space Grotesk" font-weight="700" font-size="6.5" fill="#e8e6f0">POWER</text>
<path d="M484 388 A6 6 0 1 0 494 388 M489 384 V391" fill="none" stroke="#9fd6ff" stroke-width="1.2"/>

<!-- right vent + switch bank -->
<rect x="924" y="352" width="96" height="98" rx="12" fill="#111115" stroke="#26262c" stroke-width="2"/>
<rect x="936" y="368" width="76" height="70" rx="5" fill="#060607" stroke="#5d6168" stroke-width="1.5"/>
<g stroke="#2b2b32" stroke-width="3.5"><path d="M940 380 H1008 M940 392 H1008 M940 404 H1008 M940 416 H1008 M940 428 H1008"/></g>
<rect x="954" y="398" width="34" height="10" rx="3" fill="#33333b"/>
<rect x="926" y="384" width="9" height="26" rx="4" fill="#24242a"/>
<rect x="926" y="472" width="92" height="54" rx="6" fill="#0d0d10" stroke="#232329"/>
<rect x="936" y="484" width="14" height="24" rx="3" fill="#1d1d23" stroke="#3a3a42"/><rect x="956" y="484" width="14" height="24" rx="3" fill="#1d1d23" stroke="#3a3a42"/>
<circle cx="992" cy="497" r="12" fill="#17171c" stroke="#5d6168" stroke-width="2"/>
<!-- silver dash trim and climate panel -->
<path d="M0 448 Q80 451 160 456 L160 488 Q80 484 0 480 Z" fill="url(#c2silver)" opacity="0.85"/>
<rect x="160" y="440" width="308" height="62" rx="8" fill="#101014" stroke="#2c2c33" stroke-width="2"/>
<rect x="212" y="447" width="190" height="27" rx="3" fill="#030406"/>
<text x="307" y="466" text-anchor="middle" font-family="JetBrains Mono" font-size="13" fill="#9fd6ff">22.0  AUTO  21.5</text>
<g fill="#1f1f25" stroke="#34343c"><rect x="170" y="448" width="34" height="20" rx="3"/><rect x="408" y="448" width="34" height="20" rx="3"/><rect x="170" y="474" width="34" height="20" rx="3"/><rect x="408" y="474" width="34" height="20" rx="3"/>
<rect x="210" y="479" width="30" height="16" rx="3"/><rect x="244" y="479" width="30" height="16" rx="3"/><rect x="278" y="479" width="30" height="16" rx="3"/><rect x="312" y="479" width="30" height="16" rx="3"/><rect x="346" y="479" width="30" height="16" rx="3"/><rect x="380" y="479" width="24" height="16" rx="3"/></g>
<path d="M181 461 L187 453 L193 461 Z M425 461 L431 453 L437 461 Z" fill="#ff3b3b"/><path d="M181 481 L187 489 L193 481 Z M425 481 L431 489 L437 481 Z" fill="#3aa0ff"/>
<circle cx="262" cy="487" r="2" fill="#ffc21a"/>
<path d="M160 503 L470 500 L468 511 L162 515 Z" fill="url(#c2silver)"/>
<!-- lower dash, glovebox seam, steering column -->
<path d="M0 492 Q80 494 150 500" fill="none" stroke="#1b1b20" stroke-width="2"/>
<path d="M0 640 Q60 636 120 640" fill="none" stroke="#141418" stroke-width="2"/>
<path d="M600 640 Q700 600 800 640 L830 896 L580 896 Z" fill="#060607"/>
<!-- centre console: red F Sport knee pads either side -->
<path d="M250 526 L480 522 Q472 640 426 760 Q398 830 380 896 L128 896 Q158 820 198 750 Q242 650 250 526 Z" fill="url(#c2cons)"/>
<path d="M228 522 Q205 640 150 760 Q112 840 92 896 L130 896 Q154 830 194 760 Q240 650 252 528 Z" fill="url(#c2red)"/>
<path d="M480 520 Q472 640 422 760 Q384 840 356 896 L400 896 Q426 840 458 770 Q498 650 502 524 Z" fill="url(#c2red)"/>
<path d="M234 530 Q212 645 160 760 M494 530 Q486 645 438 762" fill="none" stroke="#c4161f" stroke-width="1" stroke-dasharray="4 3" opacity="0.7"/>
<!-- audio unit -->
<path d="M252 540 L462 537 L460 626 L246 630 Z" fill="#121216" stroke="#26262c"/>
<rect x="262" y="551" width="122" height="5" rx="2" fill="#020203"/>
<text x="336" y="570" text-anchor="middle" font-family="Space Grotesk" font-weight="700" font-size="7" letter-spacing="2" fill="#7d828a">LEXUS</text>
<g font-family="Inter" font-size="6" fill="#8f949c"><text x="258" y="587">RADIO</text><text x="304" y="587">‹</text><text x="330" y="587">›</text><text x="356" y="587">MEDIA</text></g>
<circle cx="258" cy="610" r="10" fill="#1d1d23" stroke="#5d6168" stroke-width="2"/><circle cx="356" cy="610" r="10" fill="#1d1d23" stroke="#5d6168" stroke-width="2"/>
<rect x="282" y="603" width="52" height="14" rx="3" fill="#1a1a1f" stroke="#34343c"/>
<!-- shift gate and P switch (lever drawn as overlay) -->
<rect x="394" y="618" width="40" height="34" rx="4" fill="#141418" stroke="#2a2a31"/>
<g font-family="Space Grotesk" font-weight="700" font-size="7" fill="#9aa0a8"><text x="414" y="628">R</text><text x="422" y="638">N</text><text x="414" y="648">D</text><text x="402" y="648">B</text></g>
<rect x="372" y="668" width="34" height="30" rx="4" fill="#1b1b21" stroke="#4a4a55"/>
<text x="389" y="688" text-anchor="middle" font-family="Space Grotesk" font-weight="700" font-size="12" fill="{p_color}">P</text>
<!-- drive-mode row: seat heaters, ECO, dial (overlay), SPORT, EV -->
<path d="M244 636 L460 632 L452 706 L228 712 Z" fill="#101013" stroke="#232329"/>
<g font-family="Inter" font-size="5.5" fill="#8f949c"><text x="250" y="646">POSITION</text><text x="296" y="644">PUSH NORMAL</text><text x="258" y="662">ECO</text><text x="334" y="662">SPORT</text></g>
<rect x="250" y="666" width="20" height="18" rx="3" fill="#1b1b21" stroke="#3a3a44"/>
<rect x="332" y="668" width="24" height="20" rx="3" fill="#1b1b21" stroke="#3a3a44"/><text x="344" y="682" text-anchor="middle" font-family="Inter" font-weight="700" font-size="7" fill="#e8e6f0">EV</text>
<circle cx="238" cy="690" r="6" fill="#1b1b21" stroke="#c4161f" stroke-width="1.5"/><circle cx="252" cy="694" r="6" fill="#1b1b21" stroke="#c4161f" stroke-width="1.5"/>
<!-- Remote Touch controller and armrest -->
<path d="M150 720 L200 716 L196 760 L138 764 Z" fill="#08080a" stroke="#1d1d22"/>
<path d="M188 738 L372 728 Q360 820 330 896 L118 896 Q150 820 188 738 Z" fill="#141418" stroke="#26262c"/>
<path d="M200 748 L362 740" stroke="#c4161f" stroke-width="1" stroke-dasharray="4 3" opacity="0.6"/>
<path d="M262 716 Q296 706 330 712 L336 728 Q298 736 260 732 Z" fill="#202027" stroke="url(#c2silver)" stroke-width="2"/>
<g font-family="Inter" font-size="5.5" fill="#8f949c"><text x="236" y="726">MAP</text><text x="338" y="722">MENU</text></g>
<!-- door: sill, mirror switches, handle, red insert, armrest switches -->
<path d="M1032 366 L1344 420 L1344 896 L1032 896 Z" fill="url(#c2door)"/>
<path d="M1032 362 L1344 416 L1344 432 L1032 378 Z" fill="#060607"/>
<path d="M1056 400 L1112 398 L1116 438 L1058 442 Z" fill="#1a1a1f" stroke="#2a2a31"/>
<g fill="#2e2e36"><rect x="1064" y="410" width="8" height="8" rx="2"/><rect x="1076" y="410" width="8" height="8" rx="2"/><rect x="1088" y="410" width="8" height="8" rx="2"/><rect x="1100" y="410" width="8" height="8" rx="2"/></g>
<path d="M1064 540 Q1200 560 1344 600 L1344 724 Q1200 652 1100 604 Z" fill="url(#c2red)"/>
<path d="M1100 604 Q1200 652 1344 724" fill="none" stroke="#c4161f" stroke-width="1" stroke-dasharray="4 3" opacity="0.7"/>
<path d="M1046 456 Q1120 446 1184 476 Q1196 500 1186 522 Q1160 556 1112 566 Q1072 566 1056 544 Q1044 500 1046 456 Z" fill="url(#c2silver)"/>
<path d="M1062 474 Q1120 466 1168 490 Q1176 506 1168 520 Q1144 544 1110 548 Q1082 548 1072 532 Q1062 504 1062 474 Z" fill="#0b0b0d"/>
<path d="M1080 512 Q1124 500 1166 496 L1166 506 Q1126 512 1086 524 Z" fill="#c9cdd3"/>
<path d="M986 600 L1096 598 L1150 704 L1002 722 Z" fill="#111115" stroke="#26262c"/>
<g fill="#2a2a31" stroke="#3a3a42"><rect x="1010" y="618" width="20" height="12" rx="2"/><rect x="1036" y="616" width="20" height="12" rx="2"/><rect x="1020" y="642" width="22" height="13" rx="2"/><rect x="1048" y="640" width="22" height="13" rx="2"/><rect x="1032" y="668" width="22" height="13" rx="2"/><rect x="1060" y="666" width="22" height="13" rx="2"/></g>
</g>
</svg>'''


def wheel_svg():
    return SVG_OPEN + '''
<defs>
<linearGradient id="c2rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34333a"/><stop offset="0.5" stop-color="#18181c"/><stop offset="1" stop-color="#0c0c0e"/></linearGradient>
<pattern id="c2perf" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="0.8" fill="#000" opacity="0.7"/></pattern>
<linearGradient id="c2spoke" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6d9dd"/><stop offset="1" stop-color="#80858c"/></linearGradient>
<linearGradient id="c2hub" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e1e23"/><stop offset="1" stop-color="#0c0c0f"/></linearGradient>
</defs>
''' + G + '''
<!-- stalks behind the rim: wipers left, indicators right, cruise lower right -->
<path d="M548 452 L500 446 Q492 446 492 454 L494 464 Q496 470 504 470 L546 472 Z" fill="#1b1b20" stroke="#3a3a44"/>
<path d="M852 452 L900 446 Q908 446 908 454 L906 464 Q904 470 896 470 L854 472 Z" fill="#1b1b20" stroke="#3a3a44"/>
<path d="M796 584 L846 596 Q852 598 850 606 L846 612 L792 600 Z" fill="#1b1b20" stroke="#3a3a44"/>
<g font-family="Inter" font-size="5" fill="#9aa0a8"><text x="812" y="600">SET</text></g>
<!-- rim, perforated grips -->
<circle cx="704" cy="508" r="207" fill="none" stroke="url(#c2rim)" stroke-width="44"/>
<path d="M508.5 440 A207 207 0 0 0 530 620" fill="none" stroke="url(#c2perf)" stroke-width="40"/>
<path d="M899.5 440 A207 207 0 0 1 878 620" fill="none" stroke="url(#c2perf)" stroke-width="40"/>
<circle cx="704" cy="508" r="187" fill="none" stroke="#c4161f" stroke-width="1" stroke-dasharray="3 4" opacity="0.6"/>
<path d="M557 362 A207 207 0 0 1 851 362" fill="none" stroke="#4a4950" stroke-width="2" opacity="0.6"/>
<!-- side spokes and button pads -->
<path d="M492 470 L592 466 L594 566 L500 560 Z" fill="#121216"/>
<path d="M908 470 L808 466 L806 566 L900 560 Z" fill="#121216"/>
<g fill="#1f1f25" stroke="#4a4a55">
<circle cx="560" cy="496" r="18"/><circle cx="560" cy="496" r="7" fill="#2c2c33"/>
<rect x="530" y="524" width="26" height="14" rx="3"/><rect x="562" y="524" width="26" height="14" rx="3"/><rect x="530" y="544" width="26" height="14" rx="3"/><rect x="562" y="544" width="26" height="14" rx="3"/>
<circle cx="840" cy="496" r="18"/><circle cx="840" cy="496" r="7" fill="#2c2c33"/>
<rect x="812" y="524" width="26" height="14" rx="3"/><rect x="844" y="524" width="26" height="14" rx="3"/><rect x="812" y="544" width="26" height="14" rx="3"/><rect x="844" y="544" width="26" height="14" rx="3"/>
</g>
<g font-family="Inter" font-size="5.5" fill="#9aa0a8"><text x="552" y="476">MODE</text><text x="834" y="476">☎</text><text x="538" y="534">+</text><text x="538" y="554">−</text><text x="818" y="534">DISP</text></g>
<!-- airbag hub with the Lexus badge -->
<path d="M592 456 Q700 430 808 456 Q830 520 802 590 Q700 616 598 590 Q570 520 592 456 Z" fill="url(#c2hub)"/>
<ellipse cx="700" cy="500" rx="46" ry="30" fill="none" stroke="url(#c2spoke)" stroke-width="5"/>
<path d="M684 482 L694 516 L728 508" fill="none" stroke="url(#c2spoke)" stroke-width="5" stroke-linejoin="round"/>
<!-- silver lower spoke, F SPORT badge -->
<path d="M592 578 Q646 596 700 596 Q754 596 808 578 L762 692 L638 692 Z" fill="url(#c2spoke)"/>
<rect x="676" y="660" width="48" height="12" rx="2" fill="#2a2a31"/>
<text x="700" y="669" text-anchor="middle" font-family="Space Grotesk" font-weight="700" font-size="7.5" fill="#e8e6f0">F SPORT</text>
</g>
</svg>'''


def overlays(drive):
    act = 'none' if drive else 'work'
    cl = ('<dc-import name="Cluster" mode="{{mode}}" speed="{{speed}}" gear="D" fuel="{{ 0.68 }}" signal="none" mid-line="GANTRY 300 m" hint-size="360px,120px"></dc-import>' if drive
          else '<dc-import name="Cluster" mode="NORMAL" speed="{{ 0 }}" gear="P" fuel="{{ 0.68 }}" signal="none" mid-line="PARKED · EXIT 1" hint-size="360px,120px"></dc-import>')
    screen = ('''<svg viewBox="0 0 240 80" preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true" style="position: absolute; inset: 0"><rect width="240" height="80" fill="#0d1220"/><path d="M0 66 C60 60 100 46 140 40 S206 22 240 16" stroke="#24304a" stroke-width="12" fill="none"/><path d="M0 66 C60 60 100 46 140 40 S206 22 240 16" stroke="#22e5ff" stroke-width="2.5" fill="none"/><circle cx="74" cy="56" r="5" fill="#fff"/><circle cx="140" cy="40" r="4" fill="#00a85a"/><circle cx="196" cy="27" r="4" fill="#00a85a"/></svg>
<div style="position: absolute; right: 8px; top: 6px; text-align: right; font-size: 10px; line-height: 1.4; color: #c9c7d6"><div><b style="color: #fff">Work</b> · 400 m</div><div><b style="color: #fff">CV</b> · 900 m</div></div>''' if drive else
              '''<div style="position: absolute; inset: 0; background: #0d1220; padding: 8px 12px; font-size: 11px; line-height: 1.5; color: #c9c7d6"><div style="font-family: JetBrains Mono, monospace; font-size: 9px; color: #8f8da0">DESTINATIONS</div><div style="color: #22e5ff">● Work · you are here</div><div>CV · Notes · About</div></div>''')
    dial_style = f'position: absolute; left: {bx(276)}px; top: {by(648)}px; width: 54px; height: 50px; border-radius: 50%; background: radial-gradient(circle at 40% 35%, #f2f3f5, #9aa0a8 70%, #5a5f66);'
    dial = (f'<button type="button" onClick="{{{{cycleMode}}}}" aria-label="Drive mode select dial: {{{{mode}}}}" style="{dial_style} border: 3px solid {{{{modeColor}}}}; cursor: pointer; padding: 0"></button>' if drive else
            f'<div aria-hidden="true" style="{dial_style} border: 3px solid #3aa0ff"></div>')
    lever = f'<div aria-hidden="true" style="position: absolute; left: {bx(382)}px; top: {by(548)}px; width: 30px; height: 70px; border-radius: 14px 14px 8px 8px; background: linear-gradient(90deg,#8f949c,#eceef1 50%,#7d828a); transform: rotate(9deg); box-shadow: 0 6px 0 #111"></div>'
    phone = f'''<div style="position: absolute; left: {bx(930)}px; top: {by(336)}px; width: 88px; height: 160px; border-radius: 15px; background: #050507; border: 3px solid #2b2b33; box-sizing: border-box; padding: 8px; display: flex; flex-direction: column; gap: 5px; transform: perspective(800px) rotateY(-12deg)">
<div style="height: 58px; border-radius: 8px; background: #3b1d52; position: relative; overflow: hidden"><div style="position: absolute; left: 8px; top: 12px; width: 40px; height: 40px; border-radius: 20px; background: #ff2e88; opacity: 0.6"></div><div style="position: absolute; right: 6px; top: 6px; width: 22px; height: 22px; border-radius: 11px; background: #22e5ff; opacity: 0.5"></div></div>
<div style="font-size: 9px; font-weight: 600; line-height: 1.2">[Track title]</div>
<div style="font-size: 8px; color: #8f8da0; line-height: 1.2">[Artist]</div>
<div style="display: flex; justify-content: space-between; align-items: center">
<button type="button" aria-label="Previous track" style="width: 22px; height: 22px; padding: 0; border: 0; background: transparent; color: #e8e6f0"><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg></button>
<button type="button" aria-label="Pause" style="width: 22px; height: 22px; padding: 0; border: 0; background: transparent; color: #ffffff"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg></button>
<button type="button" aria-label="Next track" style="width: 22px; height: 22px; padding: 0; border: 0; background: transparent; color: #e8e6f0"><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg></button>
</div>
</div>'''
    return f'''
<div aria-hidden="true" style="position: absolute; left: {bx(66)}px; top: 14px; width: {bx(366)}px; height: {by(80)-14}px; border-radius: 10px 10px 30px 30px; background: #141419; border: 3px solid #26262e; box-sizing: border-box; overflow: hidden">
<div style="position: absolute; inset: 7px; border-radius: 6px 6px 24px 24px; background: linear-gradient(180deg,#070914,#121426)"></div>
<div style="position: absolute; left: 150px; top: 46px; width: 12px; height: 7px; border-radius: 4px; background: #fff3c4; box-shadow: 0 0 10px #fff3c4"></div>
<div style="position: absolute; left: 204px; top: 46px; width: 12px; height: 7px; border-radius: 4px; background: #fff3c4; box-shadow: 0 0 10px #fff3c4"></div>
</div>
<div style="position: absolute; left: 596px; top: -30px; transform-origin: 50% 0; transform: perspective(700px) rotateX(-22deg) rotateZ(1.5deg) scale(0.78)">
<dc-import name="Visor" active="{act}" hint-size="520px,220px"></dc-import>
</div>
<div style="position: absolute; left: {bx(274)}px; top: {by(258)}px; width: {bx(498)-bx(274)}px; height: {by(336)-by(258)}px; border-radius: 4px; overflow: hidden; border: 3px solid #1c1c22; box-sizing: border-box">{screen}</div>
<div style="position: absolute; left: {bx(700)-180}px; top: {by(405)-62}px">{cl}</div>
{dial}
{lever}
{phone}
<button type="button" aria-label="Power: engine start / stop" style="position: absolute; left: {bx(489)-20}px; top: {by(384)-20}px; width: 40px; height: 40px; border-radius: 50%; padding: 0; border: 0; background: transparent"></button>
'''
