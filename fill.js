/*
 * Be Tango — наполнение маскота. Слои (снизу вверх): фон → свечение → площадка и отражение →
 * ленты света сзади → жидкость → стекло → ленты и искры спереди.
 * render(state, t): state = { levels: {tech: 0..1, …}, active: 'tech', glow: 0..1, amp: px, slope }
 * levels — прокачка навыка (1 = 100%), каждый навык занимает не больше пятой части объёма.
 */
(function () {
  const SKILLS = {
    tech:  { name: 'Техника',         color: '#4F97F7' },
    music: { name: 'Музыкальность',   color: '#F4628C' },
    pair:  { name: 'Взаимодействие',  color: '#F59A4A' },
    var:   { name: 'Вариативность',   color: '#A26BF2' },
    feel:  { name: 'Осознавание',     color: '#38CBAE' }
  };
  const ORDER = ['tech', 'music', 'pair', 'var', 'feel'];
  const NSPK = 72;

  // Траектории свечений обведены по эталону «два цвета» (координаты увеличенной картинки эталона).
  // k — яркость, w — толщина главной нити, n — волосков в пучке, spread — ширина пучка, front — поверх фигурок
  // оттенки ореола сняты с эталона: сверху кремово-персиковый, петли — сиреневатый, низ — розово-кремовый
  const PEACH = [1.0, 0.955, 0.912], LILAC = [0.978, 0.948, 1.0], ROSE = [1.0, 0.945, 0.940], PINK = [1.0, 0.940, 0.968];
  const PATHS = [
    // большая дуга слева сверху
    { k: 1.08, w: 2.0, n: 3, spread: 9, tint: PEACH, pts: [[690,28],[560,58],[420,128],[290,214],[190,302],[112,398],[72,478],[70,545],[108,622]] },
    { k: 0.98, w: 1.8, n: 2, spread: 8, tint: PEACH, pts: [[625,92],[500,122],[370,178],[262,252],[178,335],[122,425],[112,505],[140,575],[200,642],[262,692],[335,727]] },
    { k: 0.52, w: 1.5, n: 1, spread: 0, tint: PEACH, pts: [[430,140],[310,218],[218,300],[158,392],[132,475],[152,552],[196,615]] },
    // короткая дуга у правой головы
    { k: 0.62, w: 1.6, n: 2, spread: 7, tint: PINK, pts: [[1186,200],[1184,245],[1156,286],[1110,322],[1055,355]] },
    // вложенные петли справа
    { k: 0.92, w: 2.3, n: 3, spread: 13, tint: LILAC, pts: [[1045,385],[1140,416],[1210,462],[1246,522],[1244,580],[1205,634],[1130,688],[1040,738],[940,786],[850,832]] },
    { k: 0.80, w: 1.9, n: 2, spread: 11, tint: ROSE, pts: [[1000,412],[1095,462],[1158,512],[1170,558],[1140,602],[1080,636],[1010,660],[945,670]] },
    { k: 0.62, w: 1.7, n: 2, spread: 12, tint: LILAC, pts: [[1090,448],[1180,505],[1215,562],[1190,628],[1110,690],[1010,728],[900,768],[820,800]] },
    // длинный взмах: справа сверху вниз налево, перед ногами
    { k: 0.55, w: 1.8, n: 2, spread: 11, tint: LILAC, front: true, pts: [[1040,738],[920,800],[800,858],[680,908],[560,944],[440,974],[340,1008],[262,1052],[214,1100],[196,1142],[214,1180]] },
    // петли слева внизу
    { k: 0.95, w: 2.2, n: 3, spread: 12, tint: PINK, pts: [[552,758],[430,806],[330,868],[258,934],[214,1002],[206,1070],[236,1124],[300,1170],[400,1212],[520,1240]] },
    { k: 0.75, w: 1.9, n: 2, spread: 13, tint: PINK, pts: [[560,925],[440,948],[345,978],[268,1026],[234,1080],[248,1120],[320,1150],[440,1172],[580,1170],[710,1140],[820,1098],[905,1052]] },
    // дальняя «скобка» слева
    { k: 0.68, w: 1.9, n: 2, spread: 11, tint: PEACH, pts: [[180,852],[112,898],[72,952],[64,1005],[88,1062],[140,1112],[215,1160],[300,1192],[380,1212]] },
    // дальняя «скобка» справа
    { k: 0.85, w: 2.3, n: 2, spread: 13, tint: PEACH, pts: [[1212,896],[1272,938],[1304,988],[1296,1048],[1250,1108],[1175,1158],[1080,1200],[975,1234],[880,1258]] },
    // пологие нити у пола
    { k: 0.60, w: 1.6, n: 2, spread: 11, tint: ROSE, front: true, pts: [[215,1125],[310,1190],[430,1228],[570,1238],[700,1215],[830,1185],[960,1160],[1060,1122],[1125,1080]] },
    { k: 0.45, w: 1.5, n: 1, spread: 0, tint: ROSE, pts: [[75,1070],[160,1180],[255,1232],[345,1262]] },
    { k: 0.45, w: 1.5, n: 1, spread: 0, tint: PEACH, pts: [[860,1262],[960,1232],[1070,1192],[1165,1140],[1240,1068]] }
  ];
  // Широкие мазки света по чёрному наброску Маши (16.12). Координаты — с её картинки-пометки.
  // width — толщина в середине (как нарисовано), k — сила света
  const WINGS = [
    { width: 17, k: 1.00, pts: [[445,242],[385,283],[320,340],[262,405],[228,465],[215,520],[220,570],[240,608],[272,640]] },
    { width: 21, k: 0.95, pts: [[1086,472],[1140,490],[1190,520],[1213,560],[1212,595],[1195,625],[1170,646]] },
    { width: 20, k: 0.95, pts: [[1277,527],[1296,565],[1298,605],[1275,650],[1225,695],[1185,718],[1142,736]] },
    { width: 23, k: 1.00, pts: [[608,772],[520,797],[440,830],[380,868],[335,915],[316,965],[318,1015],[340,1050],[385,1082],[440,1098],[508,1106]] },
    { width: 13, k: 0.90, pts: [[432,1009],[390,1022],[352,1040],[330,1062],[323,1085],[332,1108],[360,1125],[395,1139],[432,1148]] },
    { width: 22, k: 1.00, pts: [[234,892],[200,930],[183,975],[182,1025],[195,1070],[225,1110],[270,1142],[345,1167]] },
    { width: 11, k: 0.85, pts: [[1248,1013],[1232,1050],[1200,1090],[1160,1125],[1115,1153],[1076,1170]] },
    { width: 17, k: 0.95, pts: [[1333,963],[1350,1000],[1350,1040],[1325,1085],[1285,1125],[1240,1152],[1202,1169]] },
    { width: 4,  k: 0.70, pts: [[216,1115],[250,1158],[300,1195],[345,1215],[382,1227]] }
  ];
  const fromNote = (x, y) => [361 + (x - 439) * 0.724, 152 + (y - 169) * 0.726];

  // искры там же, где на эталоне
  const HOMES = [[470,45],[338,130],[372,160],[160,272],[222,405],[515,192],[165,570],[200,600],[125,628],[140,665],
    [1155,205],[1143,290],[312,815],[160,1040],[118,1058],[1075,940],[1078,993],[1170,785],[1125,798],[1285,890],
    [1135,640],[1192,598],[120,492],[250,880],[1105,455],[985,1215]];

  const fromRef = (x, y) => [600 + (80 + x / 1.4 - 573) * 0.962, 150 + (80 + y / 1.4 - 157) * 0.962];

  // гладкая кривая через точки, разбитая на равные шаги по 8 px
  function makePath(pts, map = fromRef) {
    const q = pts.map(a => map(a[0], a[1])), dense = [];
    for (let i = 0; i < q.length - 1; i++) {
      const p0 = q[Math.max(0, i - 1)], p1 = q[i], p2 = q[i + 1], p3 = q[Math.min(q.length - 1, i + 2)];
      for (let j = 0; j < 24; j++) {
        const t = j / 24;
        dense.push([0, 1].map(c => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t)));
      }
    }
    dense.push(q[q.length - 1]);
    const len = [0];
    for (let i = 1; i < dense.length; i++) len.push(len[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
    const L = len[len.length - 1], N = Math.max(12, Math.round(L / 8)), out = [];
    for (let i = 0, j = 0; i <= N; i++) {
      const d = L * i / N;
      while (j < len.length - 2 && len[j + 1] < d) j++;
      const k = (d - len[j]) / Math.max(1e-6, len[j + 1] - len[j]);
      out.push({ x: dense[j][0] + (dense[j + 1][0] - dense[j][0]) * k, y: dense[j][1] + (dense[j + 1][1] - dense[j][1]) * k, s: d });
    }
    out.forEach((a, i) => {
      const b = out[Math.max(0, i - 1)], c = out[Math.min(N, i + 1)], l = Math.hypot(c.x - b.x, c.y - b.y) || 1;
      a.nx = -(c.y - b.y) / l; a.ny = (c.x - b.x) / l;
    });
    return { pts: out, L };
  }

  const VERT_R = `attribute vec2 aP; attribute float aD; attribute vec2 aI; attribute vec3 aC;
varying float vD; varying vec2 vI; varying vec3 vC;
void main(){ vD = aD; vI = aI; vC = aC; gl_Position = vec4(aP.x/600.0-1.0, aP.y/600.0-1.0, 0.0, 1.0); }`;
  // uPass 0 — едва заметная тёплая подложка, 1 — тонкая светлая сердцевина и цветной ореол
  const FRAG_R = `precision mediump float; varying float vD; varying vec2 vI; varying vec3 vC; uniform float uPass;
float g(float x, float w){ return exp(-(x*x)/(w*w)); }
void main(){
  float w = vI.x, k = vI.y;
  if (k < 0.0) {
    if (uPass < 0.5) { float b = -0.055*k*g(vD, w*2.2); gl_FragColor = vec4(vec3(0.945, 0.765, 0.745)*b, b); return; }
    float m = clamp(-k*g(vD, w), 0.0, 0.85);
    gl_FragColor = vec4(mix(vec3(1.0), vC, 0.6)*m, m); return;
  }
  if (uPass < 0.5) { float a = 0.052*k*g(vD, w*6.0); gl_FragColor = vec4(vec3(0.945, 0.765, 0.745)*a, a); return; }
  float core = clamp(g(vD, w*0.80)*k*1.12, 0.0, 1.0);
  float halo = clamp((0.52*g(vD, w*2.6) + 0.24*g(vD, w*6.0))*k, 0.0, 0.82);
  float a = core + halo*(1.0 - core);
  gl_FragColor = vec4(mix(vec3(1.0), vC, 0.12)*core + vC*halo*(1.0 - core), a);
}`;

  const VERT = `attribute vec2 aPos; varying vec2 vUv;
void main(){ vUv = vec2(aPos.x*0.5+0.5, 0.5-aPos.y*0.5); gl_Position = vec4(aPos,0.0,1.0); }`;

  const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uGlass, uMask, uDepth, uBack, uFront;
uniform float uT, uAmp, uSlope, uGlow, uActive;
uniform float uCum[5], uThick[5];
uniform vec3 uCol[5], uAct;
uniform vec4 uSpk[${NSPK}];        // x, y, радиус (минус = за фигурками), яркость

#define S 1200.0
#define FLOOR 948.0
#define BOTTOM 947.0
#define RANGE 797.0
#define TAU 6.2831853
const vec3 WHITE = vec3(1.0);
const vec3 PAGE = vec3(0.969, 0.937, 0.933);
const vec3 WARM = vec3(1.0, 0.885, 0.720);
const vec3 COOL = vec3(0.770, 0.665, 1.0);

float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*0.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
vec4 over(vec4 top, vec4 bot){ return top + bot*(1.0-top.a); }
vec4 pm(vec3 c, float a){ a = clamp(a,0.0,1.0); return vec4(clamp(c,0.0,1.0)*a, a); }
float sq(float x){ return x*x; }
float gauss(float x, float w){ return exp(-sq(x/w)); }
bool outside(vec2 p){ return p.x < 0.0 || p.y < 0.0 || p.x > S || p.y > S; }

float waveFront(float x){
  return uAmp*(0.62*sin(x*0.024 + uT*2.3) + 0.38*sin(x*0.057 - uT*3.4)) + uSlope*(x - 600.0);
}
float waveBack(float x){
  return uAmp*(0.62*sin(x*0.024 + uT*2.3 + 2.4) + 0.38*sin(x*0.050 - uT*2.6 + 1.0)) + uSlope*(x - 600.0);
}

// цвет слоя на высоте h (коктейль: границы размыты и завиваются), w — доля активного навыка
vec3 layerColor(float h, out float w){
  vec3 c = uCol[0];
  w = uActive < 0.5 ? 1.0 : 0.0;
  for (int i = 1; i < 5; i++) {
    float edge = uCum[i-1];
    float has = step(0.0008, uThick[i]);
    float soft = 0.010 + min(0.030, uThick[i]*0.35);
    float k = smoothstep(edge-soft, edge+soft, h) * has;
    c = mix(c, uCol[i], k);
    w = mix(w, abs(float(i) - uActive) < 0.5 ? 1.0 : 0.0, k);
  }
  return c;
}

// искры внутри жидкости
float inner(vec2 p, float cell, float speed, float seed, float chance){
  vec2 q = vec2(p.x + 7.0*sin(p.y*0.02 + uT*0.8 + seed), p.y + uT*speed);
  vec2 id = floor(q/cell);
  float r = hash12(id + seed);
  if (r < chance) return 0.0;
  vec2 o = (id + 0.25 + 0.5*hash22(id + seed))*cell;
  float tw = sq(0.5 + 0.5*sin(uT*(1.6 + 2.2*fract(r*7.0)) + r*60.0));
  float rad = mix(1.4, 3.8, fract(r*31.0));
  float d = length(q - o);
  return (gauss(d, rad) + 0.32*gauss(d, rad*3.6)) * (0.2 + 0.8*tw);
}

vec4 liquid(vec2 p){
  float total = uCum[4];
  if (outside(p) || total < 0.001) return vec4(0.0);
  vec3 m = texture2D(uMask, p/S).rgb;
  float cover = clamp(m.r + m.g + m.b, 0.0, 1.0);
  if (cover < 0.01) return vec4(0.0);
  float side = step(m.r, m.g);
  float surf = BOTTOM - total*RANGE;
  float yF = surf + waveFront(p.x);
  float yB = min(surf - 30.0 + waveBack(p.x), yF - 7.0);
  float body = smoothstep(-1.3, 1.3, p.y - yF);
  float top = smoothstep(-5.0, 6.0, p.y - yB) * (1.0 - body);
  if (body + top < 0.003) return vec4(0.0);

  vec3 tx = texture2D(uDepth, p/S).rgb;
  float d = tx.r, u = tx.b;
  float fold = 0.052*sin(u*3.8 + p.y*0.022 + uT*0.7) + 0.022*sin(u*8.0 - p.y*0.014 - uT*1.1);
  float h = (BOTTOM - p.y)/RANGE + fold;
  float act;
  vec3 c = layerColor(min(h, total - 0.001), act);
  c = pow(clamp(mix(vec3(dot(c, vec3(0.333))), c, 1.42), 0.0, 1.0), vec3(1.20));
  vec3 deep = pow(c, vec3(1.75));
  vec3 light = mix(c, WHITE, 0.52);
  float rim = 1.0 - smoothstep(0.0, 0.50, d);

  vec3 col = mix(c, deep, rim*0.78);
  col = mix(col, light, smoothstep(0.55, 1.0, d)*0.12);
  // переливающиеся складки вдоль тела
  float s = sin(u*5.4 + p.y*0.0135 + 1.1*sin(p.y*0.011 - uT*0.55) + side*2.3 - uT*0.35);
  float hi = pow(max(s, 0.0), 3.0), lo = pow(max(-s, 0.0), 3.0);
  col = mix(col, light, hi*0.42);
  col = mix(col, deep, lo*0.68);
  // вторая, встречная волна перелива: соседний цвет «затекает» лентой
  float s2 = sin(u*3.1 - p.y*0.0175 + uT*0.45 + side*1.4);
  float act2;
  vec3 nb = layerColor(clamp(h + 0.11*s2, 0.0, total - 0.001), act2);
  col = mix(col, mix(nb, WHITE, 0.18), 0.55*pow(abs(s2), 2.0));
  // перламутр: лиловый и розовый отлив
  float ir = 0.5 + 0.5*sin(p.x*0.013 - p.y*0.009 + uT*0.6 + u*3.0);
  col = mix(col, mix(vec3(0.66,0.56,1.0), vec3(1.0,0.62,0.85), ir), 0.14*(0.7 + 0.3*sin(p.y*0.017 + u*4.0 - uT*0.8)));
  // глянец: яркая сердцевина + мягкий спад, штрихи сужаются и тают к концам
  float run1 = sq(0.5 + 0.5*sin(p.y*0.015 - uT*0.85 + side*2.0));
  float run2 = sq(0.5 + 0.5*sin(p.y*0.019 + uT*0.60 + 2.4 + side));
  float x1 = u - 0.17 - 0.035*sin(p.y*0.019 + uT*0.6);
  float x2 = u - 0.84 + 0.030*sin(p.y*0.013 - uT*0.5);
  float spec = (0.75*gauss(x1, 0.016 + 0.040*run1) + 0.38*gauss(x1, 0.13))*(0.15 + 0.85*run1)
             + (0.62*gauss(x2, 0.010 + 0.028*run2) + 0.25*gauss(x2, 0.09))*run2;
  // перелив вспыхивает там, где на стекле настоящий блик
  float hl = 0.0;
  for (int k = 0; k < 5; k++) {
    vec2 o = k == 0 ? vec2(0.0) : (k == 1 ? vec2(7.0, 0.0) : (k == 2 ? vec2(-7.0, 0.0) : (k == 3 ? vec2(0.0, 9.0) : vec2(0.0, -9.0))));
    vec4 g = texture2D(uGlass, (p + o)/S);
    float lum = dot(g.rgb, vec3(0.299, 0.587, 0.114))/max(g.a, 0.001);
    hl += smoothstep(0.78, 0.99, lum)*smoothstep(0.08, 0.55, g.a)*(k == 0 ? 0.36 : 0.16);
  }
  float travel = 0.35 + 0.65*sq(0.5 + 0.5*sin(p.y*0.022 + p.x*0.012 - uT*1.1));
  spec += hl*travel*1.25;
  col = mix(col, light, clamp(spec*1.3, 0.0, 1.0)*0.45);
  col = mix(col, WHITE, clamp(spec, 0.0, 1.0)*0.78);
  // свет снизу, от пола
  col = mix(col, mix(c, WHITE, 0.75), 0.35*gauss(p.y - BOTTOM, 55.0));
  float a = clamp(0.60 + 0.34*rim + 0.16*lo + 0.06*hi + 0.24*spec, 0.0, 0.95);

  // поверхность: верхняя «крышечка» волны
  vec3 lid = mix(c, WHITE, 0.18 + 0.07*sin(p.x*0.045 - uT*2.0));
  col = mix(col, lid, top);
  a = mix(a, 0.56, top);
  float front = gauss(p.y - yF, 2.2);
  float soft = gauss(p.y - yF - 3.0, 8.0)*body;
  col = mix(col, deep, 0.16*gauss(p.y - yF - 11.0, 8.0)*body);
  float glint = 0.55 + 0.45*sin(p.x*0.031 - uT*1.3);
  col = mix(col, WHITE, clamp(front*(0.45 + 0.45*glint) + 0.28*soft, 0.0, 1.0));
  a = max(a, front*0.80);

  // искры
  float spk = inner(p, 34.0, 9.0, 3.0, 0.66) + inner(p, 57.0, 15.0, 11.0, 0.55)*1.15;
  spk *= 1.0 + act*uGlow*1.6;
  col = mix(col, WHITE, clamp(spk, 0.0, 1.0));
  a = max(a, clamp(spk, 0.0, 0.95));

  // подсветка последнего выбранного навыка
  float lit = act*uGlow*(0.75 + 0.25*sin(uT*3.2));
  col += (mix(c, WHITE, 0.55) - col*0.55)*lit*(0.22 + 0.35*gauss(d - 0.55, 0.45));
  return pm(col, a * cover * min(1.0, body + top));
}

float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0)), f.x), f.y);
}

// дешёвая жидкость для отражения
vec4 liquidFlat(vec2 p){
  float total = uCum[4];
  if (outside(p) || total < 0.001) return vec4(0.0);
  vec3 m = texture2D(uMask, p/S).rgb;
  float cover = clamp(m.r + m.g + m.b, 0.0, 1.0);
  float body = smoothstep(-4.0, 4.0, p.y - (BOTTOM - total*RANGE + waveFront(p.x)));
  float w;
  vec3 c = layerColor((BOTTOM - p.y)/RANGE, w);
  return pm(c, 0.92*cover*body);
}

vec4 glassAt(vec2 p){
  if (outside(p)) return vec4(0.0);
  return texture2D(uGlass, p/S);
}

// «Общий маскот»: глянцевая бордово-бежевая картинка поднимается волной внутри пустого стекла
uniform sampler2D uGloss;
uniform float uMode, uFill;                 // uMode 1 — общий маскот; uFill — высота заливки 0..1

vec4 glossAt(vec2 p){
  if (outside(p) || uFill < 0.001) return vec4(0.0);
  float shape = texture2D(uGloss, p/S).a;
  if (shape < 0.004) return vec4(0.0);
  float surf = BOTTOM - uFill*RANGE;
  float yF = surf + waveFront(p.x);
  float yB = min(surf - 22.0 + waveBack(p.x), yF - 6.0);
  float body = smoothstep(-1.8, 1.8, p.y - yF);
  float top = smoothstep(-4.0, 5.0, p.y - yB) * (1.0 - body);     // дальний край волны
  if (body + top < 0.003) return vec4(0.0);

  // жидкость чуть «перетекает» внутри формы, края стоят на месте
  float d = texture2D(uDepth, p/S).r;
  vec2 flow = vec2(sin(p.y*0.021 + uT*1.1) + 0.5*sin(p.y*0.047 - uT*1.7), 0.6*sin(p.x*0.026 + uT*0.9))*3.4*smoothstep(0.05, 0.5, d);
  vec2 q = vec2(p.x + flow.x, max(p.y + flow.y, yF + 14.0*top));
  vec4 g = texture2D(uGloss, q/S);
  vec3 c = g.a > 0.004 ? g.rgb/g.a : texture2D(uGloss, p/S).rgb/shape;

  // перелив: блики самой картинки вспыхивают по очереди, по телу идёт мягкая светлая полоса
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  float travel = sq(0.5 + 0.5*sin(p.y*0.022 + p.x*0.012 - uT*1.1));
  c = mix(c, WHITE, smoothstep(0.55, 0.95, lum)*travel*0.45);
  float band = pow(max(sin(p.y*0.013 + p.x*0.008 - uT*0.9), 0.0), 8.0);
  c = mix(c, vec3(1.0, 0.90, 0.84), band*0.20);

  float spk = inner(p, 34.0, 9.0, 3.0, 0.72) + inner(p, 57.0, 15.0, 11.0, 0.62);
  c = mix(c, WHITE, clamp(spk, 0.0, 1.0)*0.85*body);

  // поверхность
  c = mix(c, mix(c, WHITE, 0.30), top);
  float front = gauss(p.y - yF, 2.4);
  float soft = gauss(p.y - yF - 3.0, 8.0)*body;
  float glint = 0.55 + 0.45*sin(p.x*0.031 - uT*1.3);
  c = mix(c, vec3(1.0, 0.95, 0.90), clamp(front*(0.50 + 0.45*glint) + 0.22*soft, 0.0, 1.0));
  float a = max(max(body, top*0.55), front*0.85);
  return pm(c, a*shape);
}

// стекло: медный кант переводим в розово-лиловый перламутр, добавляем бегущие блики
vec4 glassLook(vec2 p, float wet){
  vec4 g = glassAt(p);
  if (g.a < 0.004) return vec4(0.0);
  float d = texture2D(uDepth, p/S).r;
  vec3 c = g.rgb/g.a;
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  float copper = smoothstep(0.04, 0.26, c.r - c.b);
  float ir = 0.5 + 0.5*sin(p.x*0.011 + p.y*0.008 - uT*0.7);
  vec3 pearl = mix(vec3(0.70,0.62,0.92), vec3(0.95,0.64,0.74), ir);
  c = mix(c, pearl*(0.55 + 0.60*lum), copper*0.68);
  c = mix(c, WHITE, 0.10 + 0.25*smoothstep(0.75, 1.0, lum));
  c = mix(c, mix(COOL, vec3(1.0,0.86,0.90), ir), 0.16*smoothstep(0.1, 0.8, d));
  float run = pow(0.5 + 0.5*sin(p.y*0.016 + p.x*0.009 - uT*1.4), 10.0);
  float edge = 1.0 - smoothstep(0.02, 0.26, d);
  c = mix(c, WHITE, run*edge*0.85);
  float keep = max(smoothstep(0.93, 0.99, lum), 1.0 - smoothstep(0.02, 0.22, d));
  float a = g.a * (1.0 - 0.70*wet*(1.0 - keep));
  float rim = 1.0 - smoothstep(0.02, 0.34, d);
  float body = 1.0 - smoothstep(0.86, 0.98, lum);          // всё, кроме бликов
  c = mix(c, clamp((c - 0.74)*1.30 + 0.69, 0.0, 1.0), body);
  c *= mix(vec3(1.0), vec3(0.88, 0.76, 0.85), rim*body*0.75);
  a = min(1.0, a*(1.14 + 0.28*rim));
  return pm(c, a);
}

void sparks(vec2 p, out vec4 back, out vec4 front){
  back = vec4(0.0); front = vec4(0.0);
  for (int i = 0; i < ${NSPK}; i++) {
    vec4 s = uSpk[i];
    if (s.w < 0.01) continue;
    float r = abs(s.z);
    vec2 q = p - s.xy;
    float d2 = dot(q, q);
    if (d2 > r*r*60.0) continue;
    float dist = sqrt(d2);
    float core, halo;
    if (r > 9.0) {                       // боке: мягкое пятнышко света без края
      core = gauss(dist, r*0.80)*0.80;
      halo = gauss(dist, r*1.9)*0.50;
    } else {                             // искра: белое ядро и тёплый белый ореол
      core = gauss(dist, r*0.75);
      halo = 0.75*gauss(dist, r*2.4);
    }
    vec4 v = over(pm(WHITE, core*s.w), pm(vec3(1.0, 0.968, 0.945), halo*s.w));
    v = over(v, pm(vec3(0.945, 0.775, 0.755), 0.26*gauss(dist, r*4.2)*s.w));
    if (s.z > 0.0) front = over(v, front); else back = over(v, back);
  }
}

void main(){
  vec2 p = vUv*S;
  vec3 tx = texture2D(uDepth, vUv).rgb;
  float halo = tx.g;

  // фон: светлый центр, вокруг — мягкий розово-лиловый воздух, по краям — цвет страницы
  vec2 q0 = (p - vec2(600.0, 590.0)) / vec2(500.0, 500.0);
  float rr = length(q0);
  vec3 bg = mix(PAGE, vec3(0.945, 0.838, 0.836), gauss(rr - 0.64, 0.30));
  bg = mix(bg, vec3(0.995, 0.975, 0.972), gauss(rr, 0.42));
  bg = mix(bg, PAGE, smoothstep(0.95, 1.18, rr));
  vec4 col = vec4(bg, 1.0);

  col = over(pm(vec3(1.0, 0.985, 0.978), pow(halo, 0.75)*(0.88 + 0.12*sin(uT*TAU/5.5))), col);
  // отсвет активного навыка вокруг фигурок
  col = over(pm(mix(uAct, WHITE, 0.45), pow(halo, 1.1)*uGlow*0.42*(1.0 - 0.6*smoothstep(0.55, 1.0, halo))), col);

  // пол: мягкий глянец, свет от горизонта расходится вниз
  float hor = exp(-pow(abs(p.x - 600.0)/440.0, 4.0));
  if (p.y > FLOOR && uMode < 0.5) {            // у общего маскота пола и отражения нет
    float dy = p.y - FLOOR;
    float side = exp(-pow(abs(p.x - 600.0)/430.0, 4.0));
    // пол всегда тёплый (розовый → персиковый), цвета навыков сюда не попадают
    col = over(pm(mix(vec3(0.958, 0.730, 0.712), vec3(0.990, 0.815, 0.700), gauss(p.x - 610.0, 220.0)), 0.80*gauss(dy - 66.0, 76.0)*side), col);

    // рваные горизонтальные штрихи: шум, вытянутый по ширине, медленно переливается
    float grain  = vnoise(vec2(p.x/46.0 + uT*0.16, dy/3.6));
    float grain2 = vnoise(vec2(p.x/110.0 - uT*0.09, dy/8.5 + 17.0));
    float dash = 0.30 + 0.95*smoothstep(0.25, 0.85, 0.55*grain + 0.45*grain2);

    // отражение фигурок: чуть размыто, с лёгким горизонтальным дрожанием
    vec2 rp = vec2(p.x + (grain2 - 0.5)*(1.0 + dy*0.035), FLOOR - dy*1.10);
    float blur = 5.0 + dy*0.17;
    vec4 fig = vec4(0.0);
    for (int k = -6; k <= 6; k++) {
      vec2 o = rp + vec2(0.0, float(k)*blur*0.34);
      fig += over(glassAt(o), liquidFlat(o))*(7.0 - abs(float(k)))/49.0;
    }
    float lumF = dot(fig.rgb, vec3(0.299, 0.587, 0.114))/max(fig.a, 0.001);
    fig.rgb = mix(vec3(0.800, 0.390, 0.430), vec3(1.0, 0.905, 0.840), smoothstep(0.30, 0.95, lumF))*fig.a;
    col = over(fig * (1.0*exp(-dy/135.0)), col);

    // тёплые лучи веером от кончиков ног: слева розово-винный, справа коралловый
    vec3 cL = vec3(0.880, 0.430, 0.495);
    vec3 cR = vec3(0.985, 0.600, 0.540);
    float sl = (p.x - 362.0)/(dy + 22.0);
    float sr = (p.x - 704.0)/(dy + 22.0);
    float fall = exp(-dy/105.0)*smoothstep(0.0, 9.0, dy);
    float rayL = gauss(sl - 0.42, 0.20) + 0.55*gauss(sl - 1.15, 0.22) + 0.35*gauss(sl + 0.55, 0.18);
    float rayR = gauss(sr - 0.22, 0.17) + 0.50*gauss(sr + 0.50, 0.20) + 0.35*gauss(sr - 1.05, 0.24);
    col = over(pm(mix(cL, WHITE, 0.06), rayL*fall*(0.55 + 0.45*dash)), col);
    col = over(pm(mix(cR, WHITE, 0.06), rayR*fall*(0.55 + 0.45*dash)), col);
    // цветные столбы прямо под ногами
    float colLen = exp(-dy/150.0)*smoothstep(0.0, 6.0, dy)*(0.30 + 0.50*dash);
    col = over(pm(cL, gauss(p.x - 368.0 - dy*0.22, 12.0 + dy*0.20)*colLen), col);
    col = over(pm(cR, gauss(p.x - 710.0 - dy*0.08, 12.0 + dy*0.17)*colLen), col);

    // белые столбы света: начинаются у горизонта и расширяются книзу
    float beams = 0.0, tintW = 0.0;
    for (int k = 0; k < 6; k++) {
      float bx = k == 0 ? 278.0 : (k == 1 ? 389.0 : (k == 2 ? 512.0 : (k == 3 ? 684.0 : (k == 4 ? 788.0 : 878.0))));
      float bw = k == 0 ? 17.0 : (k == 1 ? 13.0 : (k == 2 ? 22.0 : (k == 3 ? 19.0 : (k == 4 ? 14.0 : 11.0))));
      float bk = k == 0 ? 0.72 : (k == 1 ? 0.95 : (k == 2 ? 1.0 : (k == 3 ? 0.95 : (k == 4 ? 0.70 : 0.50))));
      float x = p.x - bx - (bx - 540.0)*dy*0.0009;
      float width = bw*(0.55 + dy*0.0075);
      float live = 0.86 + 0.14*sin(uT*1.05 + float(k)*2.1);
      beams += bk*live*(1.25*gauss(x, width*0.80) + 0.34*gauss(x, width*2.2));
    }
    float len = 1.15*exp(-dy/120.0) + 0.95*gauss(dy - 62.0, 20.0) + 0.75*gauss(dy - 118.0, 24.0);
    col = over(pm(vec3(1.0, 0.978, 0.968), beams*len*(0.48 + 0.56*dash)), col);

    // тонкие блики по всему полу
    float thin = smoothstep(0.62, 0.95, vnoise(vec2(p.x/85.0 - uT*0.22, dy/2.6 + 5.0)));
    col = over(pm(WHITE, thin*0.55*side*exp(-dy/120.0)), col);
  }
  vec2 hf = vec2(p.x - 600.0, p.y - FLOOR - 1.0);
  if (uMode < 0.5) {                           // горизонт и свет у ступней
  col = over(pm(vec3(1.0, 0.930, 0.905), gauss(hf.y, 30.0)*0.82*hor), col);
  col = over(pm(vec3(1.0, 0.985, 0.955), gauss(hf.y, 8.0)*0.92*hor), col);
  col = over(pm(WHITE, gauss(hf.y, 2.8)*exp(-pow(abs(hf.x)/470.0, 4.0))), col);
  // сияние там, где ступни касаются пола, и лучи в стороны
  for (int k = 0; k < 2; k++) {
    vec2 f = p - vec2(k == 0 ? 362.0 : 704.0, FLOOR);
    float pulse = 0.90 + 0.10*sin(uT*1.6 + float(k)*2.0);
    col = over(pm(vec3(1.0, 0.925, 0.885), gauss(length(f*vec2(0.7, 1.2)), 48.0)*0.70*pulse), col);
    col = over(pm(WHITE, (gauss(f.x, 105.0)*gauss(f.y, 3.6) + gauss(length(f), 10.0))*pulse), col);
    float ang = f.y/(abs(f.x) + 26.0);
    float fan = gauss(ang - 0.11, 0.030) + 0.7*gauss(ang - 0.23, 0.045) + 0.8*gauss(ang + 0.10, 0.035);
    col = over(pm(WHITE, fan*exp(-length(f)/130.0)*smoothstep(6.0, 40.0, abs(f.x))*0.95*pulse), col);
  }
  }

  vec4 back, front;
  back = texture2D(uBack, vUv);
  front = texture2D(uFront, vUv);
  col = over(back, col);
  vec4 sBack, sFront;
  sparks(p, sBack, sFront);
  col = over(sBack, col);

  vec4 liq = liquid(p);
  col = over(liq, col);
  col = over(glassLook(p, liq.a), col);
  if (uMode > 0.5) col = over(glossAt(p), col);

  col = over(front*(1.0 - 0.50*liq.a), col);
  col = over(sFront, col);

  // лёгкое «свечение объектива»
  col.rgb += (1.0 - col.rgb)*0.10*(front.a + back.a*0.5);
  float fade = smoothstep(0.0, 110.0, p.x)*smoothstep(0.0, 110.0, S - p.x)*smoothstep(0.0, 130.0, S - p.y)*smoothstep(0.0, 60.0, p.y);
  gl_FragColor = vec4(mix(PAGE, col.rgb, fade), 1.0);
}`;

  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const clamp = v => Math.max(0, Math.min(1, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

  // искры мягко мерцают и чуть плывут: часть — на своих местах из эталона, часть — бежит по нитям
  function sparkData(t, out, paths) {
    const NH = HOMES.length, NB = 8;
    for (let i = 0; i < NSPK; i++) {
      const q = k => rnd(i * 13 + k);
      let x, y, r, a, front = false;
      const tw = 0.5 + 0.5 * Math.sin(t * (0.7 + 0.9 * q(1)) + q(2) * 6.28);
      if (i < NH) {                                   // «созвездие» эталона
        const h = fromRef(HOMES[i][0], HOMES[i][1]);
        x = h[0] + 9 * Math.sin(t * (0.22 + 0.2 * q(3)) + q(4) * 6.28);
        y = h[1] + 9 * Math.cos(t * (0.19 + 0.2 * q(5)) + q(6) * 6.28);
        const bright = i % 4 === 1;
        r = bright ? 6.2 + 2.2 * q(7) : 3.0 + 2.4 * q(7);
        a = (bright ? 0.80 + 0.20 * tw : 0.45 + 0.50 * tw);
      } else if (i < NSPK - NB) {                     // бегут по нитям
        const path = paths[i % paths.length], c = t * (16 + 14 * q(3)) / path.L + q(4), f = c - Math.floor(c);
        const P = path.pts[Math.floor(f * (path.pts.length - 1))], off = (q(5) - 0.5) * 30;
        [x, y] = swell(P.x + P.nx * off, P.y + P.ny * off, breathAt(t));
        r = i % 6 === 0 ? 4.6 : 2.0 + 1.8 * q(6);
        a = Math.pow(Math.sin(Math.PI * f), 0.8) * (0.5 + 0.5 * tw);
        front = !!PATHS[i % paths.length].front;
      } else {                                        // крупное мягкое боке
        const h = fromRef(HOMES[(i * 5) % NH][0], HOMES[(i * 5) % NH][1]);
        x = h[0] + 34 * (q(3) - 0.5) + 14 * Math.sin(t * 0.17 + i);
        y = h[1] + 34 * (q(4) - 0.5) + 14 * Math.cos(t * 0.14 + i);
        r = 9.5 + 6 * q(5);
        a = 0.30 + 0.45 * tw;
      }
      out.set([x, y, front ? r : -r, clamp(a)], i * 4);
    }
    return out;
  }

  // пучки волосков вдоль траекторий: то сходятся, то расходятся, по ним бежит свет
  // общее дыхание: все линии вместе расходятся от фигурок и сходятся обратно
  const BREATH = 5.5, SWELL = 20;          // длина вдоха-выдоха, с; размах в каждую сторону, px из 1200
  const breathAt = (t, lag = 0) => Math.sin(t * 2 * Math.PI / BREATH - lag);
  function swell(x, y, b) {
    const dx = x - 600, dy = y - 640, l = Math.hypot(dx, dy) || 1;
    return [x + dx / l * SWELL * b, y + dy / l * SWELL * b];
  }

  const smooth = (a, b, x) => { const v = clamp((x - a) / (b - a)); return v * v * (3 - 2 * v); };

  function makeRibbons(gl) {
    const paths = PATHS.map(c => makePath(c.pts));
    const strands = [];
    PATHS.forEach((c, b) => {
      for (let i = 0; i < c.n; i++) {
        const h = k => rnd(b * 31 + i * 7 + k);
        strands.push({ b, main: i === 0, h1: h(1), h2: h(2),
          from: i === 0 ? 0 : 0.12 + 0.22 * h(4), to: i === 0 ? 1 : 0.88 - 0.22 * h(5),
          side: i === 0 ? 0 : (i === 1 ? 1 : -0.7) * (0.75 + 0.35 * h(6)) });
      }
    });
    const STRIDE = 8;
    let count = 0;
    strands.forEach(s => count += paths[s.b].pts.length);
    const wings = WINGS.map(c => makePath(c.pts, fromNote));
    wings.forEach(w => count += w.pts.length * 4);
    const data = [new Float32Array(count * 2 * STRIDE + 2000), new Float32Array(count * 2 * STRIDE + 2000)];
    const buf = gl.createBuffer();

    function build(t, front, layerPx) {
      const out = data[front ? 1 : 0];
      let n = 0;
      strands.forEach(st => {
        const c = PATHS[st.b], path = paths[st.b];
        if (!!c.front !== front) return;
        const last = path.pts.length - 1, L = path.L, b = st.b;
        const i0 = Math.round(st.from * last), i1 = Math.round(st.to * last);
        const breathe = breathAt(t, (b % 4) * 0.12);
        const spreadK = 0.75 + 0.25 * Math.sin(t * 0.75 + b * 2.7 + st.h1);
        const lightAt = 0.30 + 0.40 * rnd(b + 71) + 0.16 * Math.sin(t * 0.27 + b * 1.3);  // светлая зона медленно ползёт
        const run = (t * 35 / (L + 260) + rnd(b + 133)) % 1 * (L + 260) - 130;           // мягкий перелив
        for (let i = i0; i <= i1; i++) {
          const P = path.pts[i], u = P.s / L;
          const end = (i - i0) / Math.max(1, i1 - i0);
          const taper = smooth(0, 0.40, end) * smooth(1, 0.58, end);
          const apart = 0.14 + 0.86 * Math.pow(Math.abs(u - 0.5) * 2, 1.5);
          const off = st.side * c.spread * apart * spreadK
                    + 3.0 * Math.sin(u * 2.6 + b * 2.3 + t * 0.85) * Math.sin(Math.PI * u);
          const zone = Math.exp(-Math.pow((u - lightAt) / 0.22, 2));
          const glide = Math.exp(-Math.pow((P.s - run) / 75, 2));
          const k = c.k * (st.main ? 1.0 : 0.46 + 0.20 * st.h2) * taper
                  * (0.82 + 0.80 * zone + 0.34 * glide) * (1 + 0.20 * breathe);
          let w = c.w * 1.12 * (st.main ? 1.0 : 0.68) * (0.40 + 0.60 * taper) * (1 + 0.42 * zone + 0.20 * glide + 0.20 * breathe);
          const wMin = 1.25 * 1200 / (layerPx || 1200);
          let dim = 1;
          if (w < wMin) { dim = w / wMin; w = wMin; }
          // перелив оттенка вдоль нити
          const mixTo = c.tint === LILAC ? ROSE : LILAC;
          const m = 0.22 + 0.22 * Math.sin(P.s * 0.008 - t * 0.55 + b * 2.1);
          const cr = c.tint[0] + (mixTo[0] - c.tint[0]) * m, cg = c.tint[1] + (mixTo[1] - c.tint[1]) * m, cb = c.tint[2] + (mixTo[2] - c.tint[2]) * m;
          const [x, y] = swell(P.x + P.nx * off, P.y + P.ny * off, breathe), hw = w * 13;
          const push = sgn => {
            out[n++] = x + P.nx * hw * sgn; out[n++] = y + P.ny * hw * sgn; out[n++] = hw * sgn;
            out[n++] = w; out[n++] = k * (0.3 + 0.7 * dim); out[n++] = cr; out[n++] = cg; out[n++] = cb;
          };
          if (i === i0) push(1);                        // склейка лент
          push(1); push(-1);
          if (i === i1) push(-1);
        }
      });
      // мазки: прозрачная «дымка» нужной толщины + тонкая нить внутри + две ниточки, расходящиеся к концам
      if (!front) wings.forEach((path, b) => {
        const c = WINGS[b], last = path.pts.length - 1, half = c.width * 0.5;
        const breathe = breathAt(t, (b % 3) * 0.12);
        const lightAt = 0.48 + 0.16 * Math.sin(t * 0.27 + b * 1.7);
        const run = (t * 35 / (path.L + 260) + rnd(b + 211)) % 1 * (path.L + 260) - 130;
        const tint = [PEACH, ROSE, PEACH, PINK, LILAC, PEACH, ROSE, PEACH, PINK][b];
        for (let j = 0; j < 4; j++) {                 // 0 — дымка, 1 — главная нить, 2 и 3 — ниточки
          for (let i = 0; i <= last; i++) {
            const P = path.pts[i], end = i / last, u = P.s / path.L;
            const taper = smooth(0, 0.34, end) * smooth(1, 0.66, end);
            const zone = Math.exp(-Math.pow((u - lightAt) / 0.28, 2));
            const glide = Math.exp(-Math.pow((P.s - run) / 80, 2));
            const sway = 3.0 * Math.sin(u * 2.6 + b * 1.9 + t * 0.85) * Math.sin(Math.PI * u);
            const fork = Math.pow(Math.abs(u - 0.5) * 2, 2);
            const light = (0.72 + 0.34 * zone + 0.28 * glide) * (1 + 0.16 * breathe);
            let off = sway, w, k, a;
            if (j === 0) {
              w = Math.max(1.5, half * 0.95 * (0.18 + 0.82 * taper) * (1 + 0.18 * breathe));
              a = c.k * 0.64 * light * taper; k = -a;
            } else if (j === 1) {
              off += half * 0.30 * Math.sin(u * 2.2 + b);
              w = 1.9 * (0.5 + 0.5 * taper) * (1 + 0.35 * zone);
              k = c.k * 0.80 * light * taper;
            } else {
              const side = j === 2 ? 1 : -1;
              off += side * (half * 0.55 + (half * 0.9 + 5) * fork) * (0.85 + 0.15 * Math.sin(t * 0.75 + b + j));
              w = 1.15;
              k = c.k * 0.40 * light * smooth(0, 0.42, end) * smooth(1, 0.58, end);
            }
            const [x, y] = swell(P.x + P.nx * off, P.y + P.ny * off, breathe), hw = j === 0 ? w * 2.8 : w * 13;
            const push = sgn => {
              out[n++] = x + P.nx * hw * sgn; out[n++] = y + P.ny * hw * sgn; out[n++] = hw * sgn;
              out[n++] = w; out[n++] = k; out[n++] = tint[0]; out[n++] = tint[1]; out[n++] = tint[2];
            };
            if (i === 0) push(1);
            push(1); push(-1);
            if (i === last) push(-1);
          }
        }
      });
      return { out, n, stride: STRIDE };
    }
    return { paths, buf, build };
  }

  function mount(canvas, assets) {
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');

    const progR = gl.createProgram();
    gl.attachShader(progR, sh(gl.VERTEX_SHADER, VERT_R)); gl.attachShader(progR, sh(gl.FRAGMENT_SHADER, FRAG_R));
    gl.bindAttribLocation(progR, 0, 'aP'); gl.bindAttribLocation(progR, 1, 'aD'); gl.bindAttribLocation(progR, 2, 'aI'); gl.bindAttribLocation(progR, 3, 'aC');
    gl.linkProgram(progR);
    if (!gl.getProgramParameter(progR, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(progR));
    const uPass = gl.getUniformLocation(progR, 'uPass');
    const ribbons = makeRibbons(gl);
    let layers = null, layerSize = 0;
    function drawRibbons(t) {
      if (layerSize !== canvas.width) {                // два слоя: за фигурками и перед ними
        layerSize = canvas.width;
        layers = [3, 4].map(unit => {
          const tex = gl.createTexture(), fb = gl.createFramebuffer();
          gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, layerSize, layerSize, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
          gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
          return fb;
        });
      }
      gl.useProgram(progR);
      gl.bindBuffer(gl.ARRAY_BUFFER, ribbons.buf);
      [0, 1, 2, 3].forEach(i => gl.enableVertexAttribArray(i));
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 32, 0);
      gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 32, 8);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 12);
      gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 32, 20);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      [false, true].forEach((front, j) => {
        const g = ribbons.build(t, front, layerSize);
        gl.bindFramebuffer(gl.FRAMEBUFFER, layers[j]);
        gl.viewport(0, 0, layerSize, layerSize);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bufferData(gl.ARRAY_BUFFER, g.out.subarray(0, g.n), gl.DYNAMIC_DRAW);
        [0, 1].forEach(pass => { gl.uniform1f(uPass, pass); gl.drawArrays(gl.TRIANGLE_STRIP, 0, g.n / g.stride); });
      });
      gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      [1, 2, 3].forEach(i => gl.disableVertexAttribArray(i));
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    }
    const cache = {};
    const U = n => cache[n] || (cache[n] = gl.getUniformLocation(prog, n));

    // [картинка, имя в шейдере, слот]; слоты 3 и 4 заняты лентами свечения, поэтому глянец — 5
    const TEX = [['glass', 'uGlass', 0], ['mask', 'uMask', 1], ['depth', 'uDepth', 2], ['gloss', 'uGloss', 5]].filter(t => assets[t[0]]);
    const ready = Promise.all(TEX.map(([k]) => new Promise((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = assets[k];
    }))).then(imgs => imgs.forEach((image, n) => {
      const [key, name, unit] = TEX[n];
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, key === 'glass' || key === 'gloss');
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      gl.uniform1i(U(name), unit);
    }));

    const heightOf = v => {          // доля объёма -> доля высоты
      if (v <= 0) return 0;
      const a = assets.meta.area, f = clamp(v) * (a.length - 1), i = Math.min(Math.floor(f), a.length - 2);
      return (947 - lerp(a[i], a[i + 1], f - i)) / 797 + Math.max(0, v - 0.96) * 2.0;
    };

    const spk = new Float32Array(NSPK * 4);

    function render(state, t) {
      const cum = [], thick = [], cols = [];
      let s = 0, prev = 0, lastCol = null;
      const firstKey = ORDER.find(k => (state.levels[k] || 0) > 0.002) || ORDER[0];
      ORDER.forEach(key => {
        const v = clamp(state.levels[key] || 0) / ORDER.length;
        s += v;
        const h = heightOf(s);
        cum.push(h); thick.push(h - prev); prev = h;
        if (v > 0.0004) lastCol = SKILLS[key].color;
        cols.push(...rgb(lastCol || SKILLS[firstKey].color));
      });
      drawRibbons(t);
      gl.uniform1i(U('uBack'), 3); gl.uniform1i(U('uFront'), 4);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(U('uT'), t);
      gl.uniform1f(U('uAmp'), state.amp ?? 5);
      gl.uniform1f(U('uSlope'), state.slope || 0);
      gl.uniform1f(U('uGlow'), state.glow || 0);
      gl.uniform1f(U('uActive'), Math.max(0, ORDER.indexOf(state.active)));
      gl.uniform3fv(U('uAct'), rgb(SKILLS[state.active || firstKey].color));
      gl.uniform1fv(U('uCum[0]'), cum); gl.uniform1fv(U('uThick[0]'), thick);
      gl.uniform3fv(U('uCol[0]'), cols);
      const one = state.mode === 'one', f = clamp(state.fill || 0);
      gl.uniform1f(U('uMode'), one ? 1 : 0);
      gl.uniform1f(U('uFill'), one ? f + Math.max(0, f - 0.96) * 2.0 : 0);   // высота линейная, как на экранах; у 100 % запас на волну
      if (one) gl.uniform3fv(U('uAct'), rgb('#E9A08A'));                     // тёплый отсвет вместо цвета навыка
      gl.uniform4fv(U('uSpk[0]'), sparkData(t, spk, ribbons.paths));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    return { ready, render };
  }

  window.MascotFill = { mount, SKILLS, ORDER };
})();
