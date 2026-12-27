'use strict';
/* a: images actives · b: partie qui frappe · z: zone visée (h tête, b corps, l jambes) · d: dégâts · k: projection [x,y]
   st: poids du coup, un enchaînement va du plus léger au plus lourd · lv: avancée [début,fin,vitesse] · hop: saut [image,vx,vy] · oh: passe la garde basse · kd: met au sol */
const MOVES = {
  /* ───── poings ───── */
  jab: { n: 'Direct avant', b: 'LH', z: 'h', d: 4, k: [2.2, 0], st: 6, a: [8, 11], end: 25, lv: [4, 10, 2.4],
    f: [[5, 't-8 x-3 LA38/150 l7 h61'], [9, 't-50 x9 l14 LA91/93 RA42,10/160 h60', 'i'], [12, '='], [25, 'S']] },
  cross: { n: 'Direct arrière', b: 'RH', z: 'h', d: 7, k: [3.4, 0], st: 9, a: [11, 15], end: 34, lv: [6, 13, 3],
    f: [[7, 't-42 x-5 l5 RA18/148 h60'], [12, 't50 x14 l17 h58 RA92/92 LA48/152', 'i'], [16, '='], [34, 'S']] },
  hook: { n: 'Crochet', b: 'LH', z: 'h', d: 8, k: [4, 1], st: 11, a: [12, 17], end: 38, lv: [6, 14, 3.4],
    f: [[8, 't22 x-3 l6 LA48,50/92,20 h58'], [13, 't-74 x14 l12 LA90,80/90,12 h58 RA45,8/160', 'i'], [17, 't-96 x15'], [38, 'S']] },
  uppercut: { n: 'Uppercut', b: 'RH', z: 'h', d: 11, k: [3, 9], st: 15, a: [13, 19], end: 44, lv: [5, 14, 3.4],
    f: [[9, 't-38 x4 l28 h44 RA-6/78 LA62/140'], [14, 't52 x15 l2 a-7 h68 RA96/168 LA40/140', 'i'], [20, 'RA128/174 l-6 h70'], [44, 'S']] },
  bodyhook: { n: 'Crochet au foie', b: 'RH', z: 'b', d: 8, k: [3.2, 0], st: 11, a: [12, 17], end: 37, lv: [6, 14, 3.2],
    f: [[8, 't-42 x2 l22 h48 RA18,30/88,10'], [13, 't58 x17 l28 h45 RA68,30/88,-14', 'i'], [17, 't72'], [37, 'S']] },
  bodystraight: { n: 'Direct au corps', b: 'RH', z: 'b', d: 7, k: [3.6, 0], st: 9, a: [11, 15], end: 34, lv: [5, 13, 3.4],
    f: [[7, 't-40 l14 h50 RA16/120'], [12, 't52 x15 l32 h43 RA84/87 LA62/152', 'i'], [16, '='], [34, 'S']] },
  overhand: { n: 'Marteau du poing', b: 'RH', z: 'h', d: 12, k: [6, 1], st: 16, a: [15, 21], end: 48, lv: [8, 18, 3.6], oh: 1,
    f: [[11, 't-48 x-7 l-5 RA118,30/188 h60'], [17, 't58 x20 l28 h52 RA106,12/80', 'i'], [23, 'RA66/48 l35'], [48, 'S']] },
  hammerfist: { n: 'Poing marteau', b: 'RH', z: 'h', d: 12, k: [4, -2], st: 16, a: [16, 22], end: 48, lv: [8, 18, 3.4], oh: 1,
    f: [[12, 't-30 l-12 a-8 RA172/192 h65'], [18, 't32 x14 l28 h52 RA96/86', 'i'], [23, 'RA58/44 l35'], [48, 'S']] },
  backfist: { n: 'Revers retourné', b: 'RH', z: 'h', d: 12, k: [7, 2], st: 17, a: [18, 26], end: 50, lv: [7, 21, 2.9],
    f: [[12, 'y-140 t-10 x3 l8 RA40,30/110,20 h59'], [20, 'y-262 t0 x12 l6 RA90,85/90,88 LA40/140 h62', 'l'], [26, 'y-300 RA88,85/90,85', 'l'], [50, 'S y-360']] },
  backfistlead: { n: 'Revers', b: 'LH', z: 'h', d: 6, k: [3, 0], st: 8, a: [9, 13], end: 30, lv: [4, 11, 3.4],
    f: [[6, 't12 x-2 LA70,10/178 h61'], [10, 't-60 x12 l8 LA94/96 RA35/140', 'i'], [14, '='], [30, 'S']] },
  elbow: { n: 'Coup de coude', b: 'RE', z: 'h', d: 9, k: [3.4, 1], st: 11, a: [10, 15], end: 34, lv: [4, 13, 4.4],
    f: [[6, 't-38 l8 RA58,40/172'], [11, 't62 x17 l17 h58 RA96,22/206,-30 LA40/150', 'i'], [15, 't74'], [34, 'S']] },
  superman: { n: 'Superman punch', b: 'RH', z: 'h', d: 13, k: [7, 3], st: 20, a: [16, 26], end: 50, hop: [9, 6.4, 5.4],
    f: [[8, 'l26 h44 t-36 RA16/140'], [13, 'l12 t-40 RA20/150 RL70/-40 LL-10/-60'], [18, 'l26 t54 RA95/95 LA30/130 LL24/-58 RL-48/-84', 'i'], [27, '='], [36, 'S h50'], [50, 'S']] },
  lariat: { n: 'Corde à linge', b: 'RH', z: 'h', d: 12, k: [7, 3], st: 17, a: [13, 22], end: 47, lv: [6, 20, 5.2],
    f: [[9, 't-62 l4 RA62,70/90,70 x-4 h58'], [16, 't62 x12 l8 RA92,75/93,72 LA20/80 h62', 's'], [22, 't86'], [47, 'S']] },
  shoulder: { n: 'Charge d’épaule', b: 'BD', z: 'b', d: 11, k: [9, 2.5], st: 17, a: [9, 24], end: 48, lv: [5, 24, 7],
    f: [[7, 'l30 h48 t26 RA40/118'], [13, 'l44 h57 x12 t58 RA58/158 LA10/80 RF-32 LF20', 'i'], [18, 'h59 RF22 LF-24'], [24, 'h56 RF-28 LF22'], [34, 'l24 h55 t10'], [48, 'S']] },
  headbutt: { n: 'Coup de tête', b: 'HD', z: 'h', d: 9, k: [4, 1], st: 12, a: [12, 17], end: 38, lv: [6, 15, 4.6],
    f: [[8, 'l-17 a-10 n-22 x-6 LA70,20/112 RA60,20/112'], [13, 'l32 a12 n26 x20 h57 LA30/80 RA20/70', 'i'], [17, '='], [38, 'S']] },
  /* ───── pieds ───── */
  teep: { n: 'Coup de pied frontal', b: 'RF', z: 'b', d: 8, k: [7, 1], st: 12, a: [14, 20], end: 42, lv: [4, 14, 2.4],
    f: [[9, 'x12 h66 l-2 t10 RL96/4 LA60/130 RA20/110'], [15, 'x19 l-17 h70 RL92/91 RA-12/58 LA52/132', 'i'], [20, '='], [28, 'x12 RL86/0 l0'], [42, 'S']] },
  bigboot: { n: 'Grande semelle', b: 'RF', z: 'h', d: 12, k: [8, 3], st: 17, a: [16, 22], end: 48, lv: [4, 17, 3.4],
    f: [[10, 'x12 h66 l-4 RL108/6 LA50/120 RA10/90'], [17, 'x20 l-30 h70 RL119/118 RA-22/40 LA40/110', 'i'], [22, '='], [30, 'x12 RL90/0 l0'], [48, 'S']] },
  lowkick: { n: 'Low kick', b: 'RF', z: 'l', d: 8, k: [2.4, 0], st: 9, a: [13, 18], end: 36, lv: [5, 14, 3],
    f: [[9, 'y18 x5 h61 l4 t-32 RL-26,20/-84,12'], [15, 'y82 x15 h62 l-10 t-16 RL0,62/0,64 LA60,30/132 RA-22,30/14,20', 'i'], [19, 'y92'], [36, 'S']] },
  roundhouse: { n: 'Circulaire', b: 'RF', z: 'b', d: 11, k: [5.5, 1], st: 14, a: [15, 21], end: 45, lv: [5, 15, 2.8],
    f: [[10, 'y38 x7 h66 l-7 t-30 RL52,48/-34,40 LA60/140 RA38/120'], [16, 'y88 x16 h69 l-25 t-20 RL0,98/0,99 RA-32,24/-10 LA48,20/122', 'i'], [21, 'y98'], [30, 'y50 RL50,60/-24,40 l-6'], [45, 'S']] },
  highkick: { n: 'High kick', b: 'RF', z: 'h', d: 14, k: [7, 3], st: 18, a: [18, 24], end: 52, lv: [6, 18, 3],
    f: [[12, 'y42 x8 h67 l-14 t-30 RL64,56/-24,50 LA60/140 RA38/120'], [19, 'y88 x18 h71 l-42 t-24 RL0,128/0,130 RA-40,24/-24 LA44,20/112', 'i'], [24, 'y97'], [34, 'y50 RL50,64/-24,44 l-10'], [52, 'S']] },
  sidekick: { n: 'Coup de pied latéral', b: 'LF', z: 'b', d: 11, k: [8.5, 1.5], st: 15, a: [16, 22], end: 45, lv: [3, 15, 4.4],
    f: [[10, 'y-64 x-4 h66 l-12 LL72,52/-16,30 RA40/120 LA30/110 RF-16'], [17, 'y-92 x6 h71 l-36 LL0,97/0,97 RA34,30/104 LA8,10/66', 'i'], [22, '='], [32, 'y-60 LL70,50/-10,30 l-8'], [45, 'S']] },
  spinback: { n: 'Coup de pied retourné', b: 'RF', z: 'b', d: 15, k: [11, 2.5], st: 21, a: [19, 25], end: 54, lv: [6, 20, 3.4],
    f: [[9, 'y-110 x6 h62 l12 t-20'], [14, 'y-172 x8 h67 l20 RL48/-72 RA40/120 LA30/110'], [20, 'y-186 x15 h71 l-34 RL-92/-93 RA30/90 LA40/110', 'i'], [25, '='], [36, 'y-258 RL16/-46 l0', 'l'], [54, 'S y-360']] },
  axekick: { n: 'Coup de pied marteau', b: 'RF', z: 'h', d: 14, k: [3.5, -3], st: 18, a: [20, 28], end: 52, lv: [5, 22, 3.2], oh: 1,
    f: [[10, 'x10 h67 l-4 RL98/64 LA50/130 RA10/100'], [18, 'x14 h71 l-24 RL156/160', 'o'], [25, 'x22 h66 l5 RL84/82', 'i'], [29, 'RL50/44 l12 h60'], [52, 'S']] },
  spinhook: { n: 'Crochet retourné', b: 'RF', z: 'h', d: 16, k: [9, 3], st: 22, a: [18, 27], end: 56, lv: [6, 20, 3],
    f: [[10, 'y-130 x5 h64 l8 t-20 RL20,20/-40'], [17, 'y-212 x12 h70 l-22 t0 RL0,112/0,112'], [23, 'y-276 x14 h71 l-36 RL0,128/0,126', 'l'], [28, 'y-322 RL0,108/-30,80', 'l'], [56, 'S y-360']] },
  armada: { n: 'Armada', b: 'RF', z: 'h', d: 13, k: [7, 2.5], st: 17, a: [17, 26], end: 50, lv: [5, 19, 3.2],
    f: [[9, 'y-120 x5 h62 l12 t-40 RL20,20/-30 LA70,50/90 RA40,50/60'], [16, 'y-206 x12 h70 l-14 t20 RL0,112/0,116'], [22, 'y-274 x14 h71 l-26 RL0,126/0,128 LA60,70/60,60 RA60,70/60,60', 'l'], [27, 'y-320 RL0,104/-20,80', 'l'], [50, 'S y-360']] },
  meialua: { n: 'Meia lua de compasso', b: 'RF', z: 'h', d: 16, k: [10, 3], st: 21, a: [19, 28], end: 56, lv: [5, 20, 2.6],
    f: [[10, 'y-104 h46 l34 x4 RA40/40 LA30/30'], [18, 'y-204 h56 l-92 a-14 x8 RL0,114/0,116 RA-20/0 LA4/8'], [25, 'y-278 h58 l-98 RL0,132/0,130 RA-14/4 LA8/12', 'l'], [30, 'y-326 l-70 RL0,104/-30,70', 'l'], [56, 'S y-360']] },
  sweep: { n: 'Balayette', b: 'RF', z: 'l', d: 8, k: [1.5, 5], st: 14, a: [16, 24], end: 48, lv: [5, 18, 3], kd: 1,
    f: [[9, 'y-60 h32 l22 x-2 RA10/40 LA20/30 t-20'], [16, 'y-206 h30 l26 x6 RL0,70/0,78 RA20/20 LA0/10'], [22, 'y-286 RL0,72/0,80 x10', 'l'], [28, 'y-336', 'l'], [48, 'S y-360']] },
  slide: { n: 'Glissade', b: 'RF', z: 'l', d: 8, k: [2, 5.5], st: 14, a: [8, 26], end: 50, lv: [4, 28, 7.4], kd: 1,
    f: [[8, 'l-34 a8 x-6 RL84/80 LL96/-72 RA-38,30/-14 LA24/60', 'o'], [28, '='], [39, 'l30 a14 n-10 x2 h40 RF-22 LF20 RA-10/30 LA40/90'], [50, 'S']] },
  knee: { n: 'Coup de genou', b: 'RK', z: 'b', d: 9, k: [4, 2], st: 11, a: [12, 17], end: 35, lv: [5, 14, 4.2],
    f: [[8, 'l-4 x0 h63 LA74,10/104 RA64,10/104 RL-34/-74'], [13, 'x22 l-16 h71 RL112/-18 LA40/56 RA30/48', 'i'], [17, '='], [35, 'S']] },
  flyingknee: { n: 'Genou sauté', b: 'RK', z: 'h', d: 13, k: [7, 4], st: 19, a: [15, 27], end: 50, hop: [9, 5.8, 7.4],
    f: [[8, 'l20 h44 LA-20/30 RA-10/40'], [15, 'l-8 RL116/-14 LL-22/-64 LA60/110 RA10/70', 'i'], [28, '='], [37, 'S h48'], [50, 'S']] },
  dropkick: { n: 'Dropkick', b: 'RF,LF', z: 'b', d: 15, k: [12, 3.5], st: 24, a: [17, 27], end: 66, hop: [9, 5.4, 6.6],
    f: [[8, 'l22 h42 LA-30/10 RA-30/10'], [15, 'p-58 l0 RL80/-10 LL74/-14 LA60,20/100 RA50,20/100'], [19, 'p-80 l-4 RL16/12 LL10/6 LA70,40/110 RA60,40/110', 'i'], [27, '='], [36, 'p-84 RL40/-10 LL30/-20', 'l'], [50, 'p-30 l30 h38 RL70/-50 LL50/-60'], [66, 'S']] },
  stomp: { n: 'Écrasement', b: 'RF', z: 'l', d: 9, k: [2, 0], st: 12, a: [14, 20], end: 42, lv: [4, 15, 2.6],
    f: [[9, 'x8 h68 l-6 RL102/8'], [15, 'x18 h62 l16 RL46/18', 'i'], [20, '='], [42, 'S']] },
  macaco: { n: 'Salto fouetté', b: 'RF,LF', z: 'h', d: 13, k: [4, 11], st: 22, a: [13, 22], end: 58, hop: [10, -1.2, 8.2],
    f: [[9, 'h38 l22 LA-34/0 RA-34/0'], [14, 'p-20 l-14 LA92/122 RA92/122 RL70/30 LL20/-30'], [20, 'p-96 RL92/84 LL56/30 l-16 LA160/172 RA160/172', 'l'], [32, 'p-290 RL70/10 LL50/-10', 'l'], [40, 'S p-360 h46'], [58, 'S p-360']] },
  batido: { n: 'Aú batido', b: 'RF', z: 'h', d: 13, k: [6, 4], st: 19, a: [20, 28], end: 58, lv: [4, 18, 3],
    f: [[9, 'p36 l24 h50 LA110/140 RA110/140'], [16, 'p150 l0 LA176,8/180 RA180,8/180 RL-10/-20 LL20/0', 'l'], [22, 'p172 RL-78/-80 LL52/10', 'i'], [28, '='], [37, 'p258 a-16 RL-54/-74 LL-24/-70 RA200/206 LA200/206', 'l'], [45, 'p322 a-10 l6 RL-30/-52 LL-6/-46 RA150/170 LA140/160', 'l'], [58, 'S p360']] },
  /* ───── aérien ───── */
  airpunch: { n: 'Poing plongeant', air: 1, b: 'RH', z: 'h', d: 8, k: [4, 1], st: 9, a: [8, 15], end: 30,
    f: [[5, 't-44 l10 RA20/148 RL50/-40 LL30/-60'], [9, 't52 l30 RA76/76 LA40/130', 'i'], [15, '='], [30, 'S']] },
  airkick: { n: 'Coup de pied sauté', air: 1, b: 'RF', z: 'b', d: 9, k: [5.5, 2], st: 11, a: [8, 20], end: 34,
    f: [[6, 'l-4 RL100/0 LL60/-50 LA50/110 RA10/80'], [10, 'l-14 RL90/88 LL66/-56 RA-20/40', 'i'], [20, '='], [34, 'S']] },
  flyside: { n: 'Pied volant', air: 1, b: 'LF', z: 'b', d: 12, k: [8.5, 2.5], st: 16, a: [9, 24], end: 40, av: [5, 6.4, 2.4],
    f: [[7, 'y-60 l-14 LL80,40/-20,30 RL70/-60'], [12, 'y-90 l-34 LL0,96/0,96 RL60,-10/-60 RA30,30/100 LA10,10/60', 'i'], [24, '='], [40, 'S']] },
  tornado: { n: 'Tornade', air: 1, b: 'RF', z: 'h', d: 14, k: [8, 3], st: 18, a: [14, 24], end: 42, av: [4, 3, 3],
    f: [[7, 'y-150 l4 RL50/-40 LL50/-50 LA40/120 RA40/120'], [14, 'y-216 l-16 RL0,100/0,104 LL50/-60', 'l'], [20, 'y-276 l-24 RL0,112/0,112', 'l'], [26, 'y-330 RL0,90/-20,60', 'l'], [42, 'S y-360']] },
  divekick: { n: 'Pied plongeant', air: 1, b: 'RF', z: 'b', d: 10, k: [4.5, 1], st: 12, a: [9, 60], end: 60, av: [8, 5.6, -8], land: 14,
    f: [[7, 'l-6 RL96/-4 LL80/-40 LA30/110 RA0/60'], [10, 'l-14 RL38/38 LL86/-44 RA-40/0', 'i'], [60, '=']] },
  airaxe: { n: 'Marteau aérien', air: 1, b: 'RF', z: 'h', d: 13, k: [3, -9], st: 16, a: [13, 21], end: 40, oh: 1,
    f: [[10, 'l-26 RL154/160 LL40/-50 LA40/100 RA0/60', 'o'], [17, 'l8 RL70/66 LL30/-60', 'i'], [22, 'RL36/20'], [40, 'S']] },
  slam: { n: 'Double marteau', air: 1, b: 'RH', z: 'h', d: 14, k: [3, -10], st: 17, a: [13, 21], end: 42, oh: 1,
    f: [[10, 'l-22 a-12 RA168/196 LA168/196 RL20/-80 LL30/-70', 'o'], [17, 'l34 a14 RA72/64 LA72/64 RL60/-30 LL50/-40', 'i'], [22, 'RA40/30 LA40/30'], [42, 'S']] }
};
/* ───── projections : f = l'attaquant, v = la victime (x devant lui, h hauteur du bassin, p bascule), image par image ensemble.
   grip : main, entre quelles articulations de la victime, début, fin. Tout ce qui part devant bascule vers l'arrière, tout ce qui passe derrière roule par-dessus. ───── */
const THROWS = {
  hip: { n: 'Grand fauchage', d: 10, z: 'b', rel: 29, end: 54, k: [10, -4], st: 18, clear: 1, mv: [5, 24, 1.6], grip: [['R', 'neck', 'chest', .25, 0, 31], ['L', 'shL', 'elL', .7, 0, 27]],
    f: [[7, 'l12 h57 x4 t10 LA84/80 RA88/100'], [14, 'l-6 a-4 h62 x10 t24 LF34 RL52/16'], [22, 'l26 a4 h58 x20 t-16 RL-14/-34 LA70/60 RA84/70'], [29, 'l58 a10 h47 x26 t-30 RL-72/-84 LA50/40 RA66/44', 'i'], [38, 'l54 h46'], [54, 'S']],
    v: [[0, 'x54 h62 p0'], [7, 'x50 h61 p-3 l4 n6 RA66/104 LA60/96 RL10/-14 LL-8/-26'], [14, 'x54 h61 p-14 l0 n14 RA80/120 LA70/110 RL22/-2 LL2/-14'], [22, 'x70 h56 p-52 n26 a8 RA96/130 LA40/90 RL66/36 LL34/8'], [29, 'x88 h20 p-88 n30 a10 RA100/120 LA-20/10 RL62/40 LL80/20']] },
  toss: { n: 'Éjection', d: 12, z: 'b', rel: 38, end: 64, k: [9, 5.5], st: 22, grip: [['R', 'chest', 'neck', .5, 0, 41], ['L', 'hip', 'chest', .1, 0, 41]],
    f: [[8, 'l30 a10 h42 x8 LA72/90 RA84/96'], [17, 'l2 a-4 h60 x4 LA120/140 RA120/140'], [25, 'l-6 a-6 h67 x0 LA168/178 RA164/176'], [31, 'l-16 a-10 h54 x-4 LA176/190 RA172/188'], [38, 'l30 a10 h58 x12 LA104/92 RA104/92', 'i'], [46, 'l34 h55'], [64, 'S']],
    v: [[0, 'x52 h62 p0'], [8, 'x44 h62 p-6 n8 RA70/110 LA60/100 RL14/-10 LL0/-20'], [17, 'x30 h104 p-52 n16 RA100/140 LA40/90 RL50/10 LL20/-20'], [25, 'x-18 h158 p-88 n12 a-8 RA120/140 LA-30/10 RL24/-20 LL4/-40'], [31, 'x-26 h146 p-86 n4 a-12 RA130/150 LA-30/0 RL10/-20 LL-6/-40'], [38, 'x32 h134 p-104 n14 a4 RA110/130 LA10/40 RL40/0 LL20/-20']] },
  suplex: { n: 'Suplex', d: 15, z: 'h', rel: 33, end: 66, k: [-9.5, -5], st: 24, back: 1, clear: 1, grip: [['R', 'hip', 'chest', .75, 0, 36], ['L', 'hip', 'chest', .35, 0, 36]],
    f: [[8, 'l24 a12 h46 x12 LF30 RF-12 LA74/90 RA74/90'], [16, 'l-4 a-6 h64 x8 n-10 LA84/96 RA84/96'], [25, 'l-52 a-22 h56 x4 n-22 LA112/130 RA112/130', 'l'], [33, 'l-98 a-32 h44 x0 n-24 LA140/160 RA140/160', 'i'], [46, '='], [66, 'S']],
    v: [[0, 'x50 h62 p0'], [8, 'x46 h62 p8 l6 n10 RA60/80 LA50/70 RL8/-14 LL-8/-26'], [16, 'x34 h82 p20 n6 RA80/110 LA60/90 RL-6/-40 LL18/-30'], [25, 'x6 h100 p92 n-10 RA110/140 LA90/120 RL-20/-50 LL10/-30'], [33, 'x-66 h72 p176 n24 a10 RA150/150 LA130/140 RL-30/-60 LL20/-20']] },
  takedown: { n: 'Double jambe', d: 9, z: 'l', rel: 28, end: 54, k: [6.5, -4], st: 18, leg: 1, clear: 1, mv: [6, 26, 2.4], grip: [['R', 'hpR', 'knR', .85, 0, 30], ['L', 'hpL', 'knL', .85, 0, 30]],
    f: [[7, 'l58 a6 n-22 h36 x12 LF34 RF-30 LA62/80 RA62/80'], [14, 'l48 a4 n-20 h46 x20 LF36 RF-14 LA60/84 RA60/84'], [20, 'l42 n-20 h56 x22 LA66/90 RA66/90'], [28, 'l74 a8 n-16 h30 x30 LF44 RF-20 LA54/60 RA54/60', 'i'], [38, '='], [54, 'S']],
    v: [[0, 'x58 h62 p0'], [7, 'x72 h62 p6 a10 n14 RA40/70 LA40/60 RL10/-12 LL-8/-24'], [14, 'x74 h72 p-4 a14 n18 RA60/90 LA50/80 RL40/-24 LL28/-34'], [20, 'x78 h84 p-34 a10 n22 RA80/110 LA10/50 RL66/-6 LL54/-16'], [28, 'x98 h20 p-90 n30 a10 RA96/110 LA-20/10 RL66/10 LL78/-6']] },
  tesoura: { n: 'Planchette', d: 11, z: 'b', rel: 29, end: 38, k: [9.5, 3.5], st: 18, back: 1, lie: 1, grip: [['R', 'neck', 'shR', .6, 0, 26], ['L', 'neck', 'shL', .6, 0, 26]],
    f: [[7, 'l14 h54 x4 LA86/90 RA86/96'], [14, 'p-36 l4 a12 n14 x0 RL96/58 LL62/-58 LA96/110 RA96/112'], [21, 'p-82 l0 a8 n20 x-8 RL74/58 LL66/-34 LA96/104 RA96/104'], [29, 'p-90 a6 n16 x-14 RL104/102 LL62/-26 LA112/130 RA112/130', 'i'], [38, 'p-88 RL84/50 LL58/-30 RA60/50 LA50/40']],
    v: [[0, 'x52 h62 p0'], [7, 'x46 h61 p8 l4 n4 RA66/90 LA60/84 RL8/-14 LL-8/-26'], [14, 'x36 h66 p34 n-6 RA90/120 LA80/110 RL-8/-30 LL12/-20'], [21, 'x10 h88 p88 n-10 RA100/130 LA90/120 RL-14/-50 LL16/-24'], [25, 'x-16 h108 p118 n4 RA120/140 LA100/120 RL-4/-50 LL26/-24'], [29, 'x-50 h112 p146 a8 n14 RA110/140 LA90/110 RL10/-40 LL34/-20']] }
};
MOVES.grab = { n: 'Saisie', b: 'GR', z: 'b', d: 0, k: [0, 0], st: 10, a: [9, 13], end: 36, lv: [3, 11, 4.6], grab: 1,
  f: [[5, 'l10 h56 LA50,20/110 RA50,20/110'], [10, 'l26 h52 x14 LA84,14/86,-10 RA84,14/86,-10', 'i'], [14, 'LA76/100 RA76/100'], [36, 'S']] };

/* ───── styles ───── direction : F avant, B arrière, D bas, U haut */
const STYLES = {
  boxe: { n: 'Boxe', short: 'Poings vifs, meilleures esquives', bars: [4, 3, 5, 2], spd: 1.11, pow: 1.2, wt: 1.03, dodge: 5, guardPose: 'l12 a10 h57 t-8 RA66,2/172 LA70,2/166',
    stance: 'l11 a8 t-24 n-6 h62 LF23 RF-23 RA38,14/158,-6 LA58,8/142,-4', bob: [2.6, .15],
    combos: { PPT: { id: 'uppercut', n: 'Un, deux, uppercut' }, PKP: { id: 'overhand', n: 'Bas puis haut' }, PPK: { id: 'knee', n: 'Un, deux, genou' } },
    m: { P: ['jab', 'cross', 'hook'], PF: ['overhand'], PB: ['backfist'], PD: ['bodyhook'], PU: ['uppercut'], K: ['lowkick', 'teep'], KF: ['teep'], KB: ['knee'], KD: ['sweep'], KU: ['knee'], T: ['headbutt'], TF: 'hip', TB: 'tesoura', TD: ['elbow'], RP: ['superman'], RK: ['slide'], AP: ['airpunch'], APD: ['slam'], AK: ['airkick'], AKF: ['flyside'], AKD: ['divekick'] } },
  tkd: { n: 'Taekwondo', short: 'Pieds sautés et retournés', bars: [4, 4, 3, 3], spd: 1.06, pow: .95, wt: .95, dodge: 0, guardPose: 'l2 a6 h60 t-40 RA60,2/170 LA66,2/160',
    stance: 'l3 a3 t-52 n0 h65 LF24 RF-22 RA40,10/138 LA44,0/104', bob: [4.2, .2],
    combos: { KKK: { id: 'spinback', n: 'Triple pied' }, PPK: { id: 'spinhook', n: 'Cyclone' }, PKK: { id: 'axekick', n: 'Couperet' } },
    m: { P: ['jab', 'cross'], PF: ['backfistlead'], PB: ['backfist'], PD: ['bodystraight'], PU: ['uppercut'], K: ['roundhouse', 'highkick'], KF: ['sidekick'], KB: ['spinback'], KD: ['lowkick'], KU: ['axekick'], T: ['headbutt'], TF: 'hip', TB: 'tesoura', TD: ['spinhook'], RP: ['superman'], RK: ['flyingknee'], AP: ['airpunch'], APD: ['airaxe'], AK: ['tornado'], AKF: ['flyside'], AKD: ['divekick'] } },
  lutte: { n: 'Lutte', short: 'Lent, saisit et éjecte', bars: [2, 5, 2, 5], spd: .95, pow: 1.05, wt: 1.09, dodge: -2, guardPose: 'l22 a14 h50 t0 RA70,6/168 LA76,6/162',
    stance: 'l24 a10 t-14 n-14 h53 LF26 RF-28 RA46,24/96,4 LA58,18/98,0', bob: [2, .1],
    combos: { PPT: { id: '@suplex', n: 'Enchaîné suplex' }, PPK: { id: 'bigboot', n: 'Chasse-corps' }, KPP: { id: 'lariat', n: 'Bulldozer' } },
    m: { P: ['jab', 'cross', 'hammerfist'], PF: ['lariat'], PB: ['elbow'], PD: ['bodyhook'], PU: ['uppercut'], K: ['lowkick', 'teep'], KF: ['bigboot'], KB: ['dropkick'], KD: ['stomp'], KU: ['knee'], T: ['headbutt'], TF: 'toss', TB: 'suplex', TD: 'takedown', RP: ['shoulder'], RK: ['dropkick'], AP: ['airpunch'], APD: ['slam'], AK: ['airkick'], AKF: ['flyside'], AKD: ['divekick'] } },
  capo: { n: 'Capoeira', short: 'Acrobate, glissades et marteaux', bars: [5, 3, 4, 2], spd: 1.1, pow: 1.03, wt: .96, dodge: 2, guardPose: 'l16 a10 h52 t-20 RA70,8/176 LA76,4/160',
    stance: 'l14 a6 t-30 n-4 h56 LF24 RF-30 RA30,30/90,10 LA62,16/120,0', bob: [3, .075],
    combos: { PPK: { id: 'meialua', n: 'Compasso' }, KKK: { id: 'macaco', n: 'Tourbillon' }, KPK: { id: 'spinhook', n: 'Rasteira' } },
    m: { P: ['backfistlead', 'elbow'], PF: ['hook'], PB: ['backfist'], PD: ['bodystraight'], PU: ['uppercut'], K: ['roundhouse', 'armada'], KF: ['teep'], KB: ['meialua'], KD: ['sweep'], KU: ['macaco'], T: ['headbutt'], TF: 'hip', TB: 'tesoura', TD: ['batido'], RP: ['flyingknee'], RK: ['slide'], AP: ['airpunch'], APD: ['airaxe'], AK: ['tornado'], AKF: ['flyside'], AKD: ['divekick'] } }
};

/* ───── poses de réaction ───── */
const REACT = {
  /* choc reçu : la partie touchée part d'abord, le reste du corps suit, puis revient en garde. H direct · T tournant · U par-dessous · D par-dessus · B corps · L jambe */
  hurtH: [[2, 'n-40 l-6 a-6 x-4 h60 RA30/132 LA52/120', 'o'], [7, 'l-27 a-13 n-22 x-14 h56 t16 RA-4/52 LA16/64'], [13, 'l-14 a4 n20 x-11 h53 t4 RA14/70 LA28/84'], [22, 'S']],
  hurtT: [[2, 'y-10 t-44 n-28 l-4 x-4 h60', 'o'], [7, 'y-50 t-66 l8 a14 n26 x-13 h52 RA-6/44 LA8/40'], [13, 'y-26 t-40 l20 a14 n18 x-10 h51 RA10/60 LA20/70'], [22, 'S']],
  hurtU: [[2, 'n-46 a-12 l-8 x-3 h66 RA20/80 LA30/80', 'o'], [7, 'l-30 a-24 n-34 x-12 h67 RA-26/20 LA-6/34'], [14, 'l0 a8 n16 x-10 h50 RA6/50 LA16/60'], [22, 'S']],
  hurtD: [[2, 'n34 l22 a12 x2 h54', 'o'], [7, 'l50 a28 n28 x-4 h40 RA6/20 LA12/30'], [14, 'l38 a20 n6 x-6 h43 RA16/50 LA24/60'], [22, 'S']],
  hurtB: [[2, 'l12 a22 n10 x-12 h57 RA24/84 LA32/80', 'o'], [7, 'l42 a32 n26 x-22 h48 RA28,14/96,-20 LA34,14/88,-20'], [15, 'l34 a24 n14 x-16 h50 RA30,14/98,-20 LA36,14/90,-20'], [23, 'S']],
  hurtL: [[2, 'l4 a4 x4 h54', 'o'], [7, 'y16 l26 a12 n-10 x9 h41 RA-8/30 LA10/50'], [14, 'l20 a10 n-6 x5 h46 RA10/60 LA30/80'], [22, 'S']],
  tumble: [[4, 'l-14 a-10 n-10 RL44/-10 LL64/-20 RA60,30/90 LA80,30/110'], [20, 'l10 a16 n10 RL60/-50 LL76/-40 RA30,40/60 LA50,40/80'], [60, '=']],
  getup: [[0, 'p-86 l0 a4 n10 RL20/-14 LL48/-50 RA-24/-6 LA-14/10'], [9, 'p-46 l4 a14 n20 RL78/-34 LL92/-20 RA-84/-64 LA-66/-40'], [18, 'p0 l46 a12 n-8 h33 LA44/20 RA22/2 RF-14 LF26'], [25, 'l32 a10 h48 LA54/110 RA40/100 RF-20 LF22'], [32, 'S']],
  getupF: [[0, 'p86 l0 a0 n-10 RL-4/-10 LL8/-30 RA100/150 LA84/138'], [9, 'p60 l0 a-6 n-24 RL4/-26 LL40/-40 RA70/56 LA56/62'], [18, 'p0 l58 a10 n-20 h34 RA20/2 LA34/12 RF-30 LF16'], [25, 'l34 a10 n-6 h48 LA54/110 RA40/100 RF-24 LF20'], [32, 'S']],
  kip: [[0, 'p-86 l0 a6 n14 RL30/0 LL40/10 RA150/170 LA150/170'], [8, 'p-124 l0 a20 n24 RL116/96 LL124/104 RA168/178 LA168/178 u0', 'o'], [14, 'p-46 l-14 a-16 n-10 RL34/-34 LL44/-30 RA120/150 LA120/150 u16', 'l'], [19, 'p0 l22 a10 h42 u0 RA40/70 LA50/80 RF-16 LF18'], [28, 'S']],
  unroll: [[0, 'h36 l34 a16'], [7, 'S']],
  /* sonné : le corps tangue d'avant en arrière, la tête suit en retard, les bras pendent */
  stun: [[5, 'l-22 a-12 n-14 x-10 h60 RA110,50/160 LA70,60/120'], [16, 'l8 h55 x-3 RA8,20/26 LA18,20/42 n18 t8'], [28, 'l-7 a-4 h57 x-9 n-14 t-12 RA-12,20/6 LA6,20/24'], [41, 'l18 a8 h51 x5 n24 t10 RA24,16/40 LA34,16/56'], [54, 'l-2 h56 x-5 n-8 t-6 RA0,18/18 LA12,18/32'], [68, 'l10 h54 x0 n10']],
  /* esquives : la tête décrit un arc continu, elle ne reste jamais posée au même endroit */
  slip: [[4, 'l34 a10 n8 x6 h48 t28 RA54,2/168 LA62,2/160', 'o'], [9, 'l39 a13 x13 h45 t12 n2'], [14, 'l27 a10 x15 h50 t-12 n-4'], [21, 'S']],
  back: [[4, 'l-24 a-13 n-6 x-12 h60 RA50,4/164 LA66,4/150', 'o'], [9, 'l-31 a-17 x-18 h57 n2 t-32'], [14, 'l-15 a-8 x-13 h59 n4'], [21, 'S']],
  sway: [[4, 'l28 a21 n-12 x-20 h52 RA44,6/150 LA52,4/140', 'o'], [9, 'l33 a25 x-25 h50'], [14, 'l22 a15 x-15 h54 n-6'], [22, 'S']],
  duck: [[4, 'l38 a15 n-10 x-2 h33 RA64,2/172 LA70,2/166 t8', 'o'], [9, 'l43 a18 x5 h30 t-4 n-14'], [14, 'l33 a13 x9 h37 t-14 n-8'], [22, 'S']],
  weave: [[5, 'l56 a20 n-14 x8 h47 t34 RA62,2/172 LA68,2/166 LF34 RF-20', 'o'], [10, 'l54 h46 t0 RF26 LF-12'], [15, 'l40 h50 t-30 LF28 RF-20'], [23, 'S']],
  airdodge: [[4, 'l30 a20 RL96/-30 LL90/-40 RA70,6/160 LA76,6/150', 'o'], [16, '='], [24, 'S']],
  block: [[2, 'x-7 l2'], [12, 'x0']],
  parry: [[3, 't34 x8 l8 h60 LA80,10/120 RA40,4/160', 'o'], [12, '='], [20, 'S']],
  hang: [[6, 'l8 a4 n-16 RA150/170 LA6,40/34 RL34/-6 LL10/-30'], [13, 'l6 a2 n-14 RA176/182 LA44,26/84 RL22/-28 LL-2/-30'], [21, 'l4 a0 n-10 RA176/182 LA170/178 RL16/-10 LL2/-18']],
  climb: [[0, 'l4 a0 n-10 RA176/182 LA170/178 RL16/-10 LL2/-18'], [9, 'l12 a6 n-12 RA110/150 LA110/150 RL34/-34 LL14/-24'], [16, 'l40 a14 n-18 RA60/70 LA60/70 RL66/-30 LL50/-34'], [23, 'l44 a14 n-10 RA40/84 LA46/90 RL56/-46 LL50/-44'], [33, 'S']],
  grabbed: [[4, 'l-6 RA80,20/110 LA70,20/100 RL20/-10 LL10/-20 n-10'], [40, 'l-16 a-10 RA100,40/130 LA60,40/80 RL50/-20 LL20/-40']],
  /* victoires, une par style ; la fin tourne en boucle (LOOP), le corps ne se fige jamais */
  win: [[7, 'l22 a10 h54 RA10/110 LA40/140 t-20'], [15, 'l-6 a-8 t18 n-14 h70 LF14 RF-14 RA170,14/178 LA40/130'], [25, 'l3 a2 t4 n-4 h62 RA128,18/196 LA48/138'], [33, 'l-8 a-9 t20 n-16 h70 RA172,14/180 LA36/126'], [43, 'l2 t6 n-6 h63 RA134,18/194 LA46/136'], [51, 'l-6 a-8 t18 n-14 h70 RA170,14/178 LA40/130'], [72, 'l-2 a-5 t10 n-10 h68 RA164,18/174 LA36/122'], [90, 'l-6 a-8 t18 n-14 h70 RA170,14/178 LA40/130']],
  win2: [[10, 'l32 a18 n10 h48 LF18 RF-18 RA20,30/70,10 LA20,30/70,10'], [20, 'l-10 a-14 n-20 h68 RA76,62/164,20 LA76,62/164,20'], [38, 'l7 a4 n0 h58 RA58,56/128,30 LA58,56/128,30'], [56, 'l-10 a-14 n-20 h68 RA76,62/164,20 LA76,62/164,20']],
  win3: [[12, 'l0 a0 t0 n0 h71 LF7 RF-7 RA6,8/12,4 LA6,8/12,4'], [26, 'l38 a8 n16 h70 x-6 RA10,6/12,4 LA10,6/12,4'], [36, 'l40 a8 n18'], [52, 'l-1 a-2 n-4 h71 x0 RA4,10/14,6 LA4,10/14,6'], [74, 'l1 a2 n0 h69.5 RA8,12/20,8 LA8,12/20,8'], [96, 'l-1 a-2 n-4 h71 RA4,10/14,6 LA4,10/14,6']],
  win4: [[8, 'l16 h52 x-6 LF20 RF-20 RA60/120 LA60/120'], [16, 'l-4 a-6 t26 n-8 h62 x-9 RA138,20/178,6 LA118,20/166,6'], [24, 'l6 a4 t0 n4 h55 x0 RA120,34/150,30 LA120,34/150,30'], [32, 'l-4 a-6 t-26 n-8 h62 x9 RA118,20/166,6 LA138,20/178,6'], [40, 'l6 a4 t0 n4 h55 x0 RA120,34/150,30 LA120,34/150,30'], [48, 'l-4 a-6 t26 n-8 h62 x-9 RA138,20/178,6 LA118,20/166,6']],
  /* salut avant le premier coup */
  salut: [[8, 'l20 a10 h57 x4 t0 RA62/116 LA62/112'], [13, 'l14 h60 x8 RA78/92 LA78/90', 'i'], [18, 'l16 h59 x4 RA60/112 LA62/108'], [23, 'l14 h60 x8 RA78/92 LA78/90', 'i'], [38, 'S']],
  salut2: [[9, 'l30 a16 n8 h50 LF20 RF-20 RA20,30/60,10 LA20,30/60,10'], [19, 'l-8 a-11 n-16 h67 RA70,60/150,24 LA70,60/150,24'], [26, '='], [40, 'S']],
  salut3: [[8, 'l0 a0 t0 n0 h70 LF8 RF-8 RA8,6/12,4 LA8,6/12,4'], [18, 'l34 a8 n14 h69 x-5 RA12,6/14,4 LA12,6/14,4'], [24, '='], [40, 'S']],
  salut4: [[10, 'l26 a10 h48 t20 x6 RA50,20/110 LA10,30/40'], [20, 'l-4 a-4 h62 t-20 x-6 RA20,30/60 LA130,20/170 LF20 RF-20'], [27, 'l0 h60'], [40, 'S']]
};
/* états qui bouclent : [début, fin], la pose de début et celle de fin sont les mêmes */
const LOOP = { win: [15, 90], win2: [20, 56], win3: [52, 96], win4: [16, 48] }, loopT = (s, t) => { const l = LOOP[s]; return l && t > l[1] ? l[0] + (t - l[0]) % (l[1] - l[0]) : t; };
for (const id in STYLES) {
  const s = STYLES[id]; s.id = id; s.pose = parsePose(s.stance); s.keys = {}; s.react = {}; s.guard = parsePose(s.guardPose, s.pose, s.pose);
  s.crouch = parsePose('h36 l30 a12', s.pose, s.pose); s.crouchG = parsePose('h34 l26 a14 RA64,2/172 LA70,2/166', s.pose, s.pose);
  for (const m in MOVES) s.keys[m] = buildKeys(MOVES[m].f, s.pose);
  for (const m in THROWS) { s.keys['T' + m] = buildKeys(THROWS[m].f, s.pose); s.keys['V' + m] = buildKeys(THROWS[m].v, s.pose); }
  for (const m in REACT) if (m.startsWith('hurt')) for (let q = 0; q < 3; q++) s.react[m + q] = buildKeys(REACT[m], s.pose, [.62, 1, 1.34][q]); else s.react[m] = buildKeys(REACT[m], s.pose);
}
for (const m in MOVES) MOVES[m].id = m;
Object.assign(STYLES.boxe, { win: 'win', salut: 'salut' }); Object.assign(STYLES.lutte, { win: 'win2', salut: 'salut2' }); Object.assign(STYLES.tkd, { win: 'win3', salut: 'salut3' }); Object.assign(STYLES.capo, { win: 'win4', salut: 'salut4' });
/* façon dont le corps encaisse, selon la trajectoire du coup */
for (const [k, l] of [['T', 'hook backfist backfistlead lariat elbow highkick spinhook armada meialua tornado'], ['U', 'uppercut macaco flyingknee'], ['D', 'overhand hammerfist axekick batido airaxe slam headbutt']]) for (const m of l.split(' ')) MOVES[m].rt = k;
for (const m in THROWS) THROWS[m].id = m;
const LAP = parsePose('RL30/-20 LL50/-40', null, STYLES.boxe.pose);
/* seconde phase de la ginga (capoeira) */
STYLES.capo.ginga = parsePose('l22 h54 t24 LF18 RF20 RA70,20/130 LA20,30/80 x8', STYLES.capo.pose, STYLES.capo.pose);
