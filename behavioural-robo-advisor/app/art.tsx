/** One flat drawing for each question, in the same room and the same colours. */
const INK = "#16231f";
const [SAGE, LEAF, PALE, RED, WOOD, DARKWOOD, GOLD] = ["#a9d0c4", "#6fa698", "#f3f8f6", "#c4503a", "#b98a5c", "#a1754a", "#dba13a"];
const Window = ({ x = 60, y = 90 }: { x?: number; y?: number }) => <g transform={`translate(${x} ${y})`}><rect width="210" height="250" rx="4" fill={PALE} /><rect x="14" y="14" width="182" height="222" fill={SAGE} /><path d="M14 180h40v-50h36v30h34V94h40v86h32v56H14z" fill={LEAF} /><path d="M105 14v222M14 125h182" stroke={PALE} strokeWidth="8" /></g>;
const Mug = ({ x = 352, y = 564 }: { x?: number; y?: number }) => <g transform={`translate(${x - 352} ${y - 564})`}><path d="M352 612h72l-7 74q-2 12-14 12h-30q-12 0-14-12z" fill="#fff" /><path d="M421 632q34 0 28 24t-34 20" fill="none" stroke="#fff" strokeWidth="9" /><path d="M376 594q-10-16 2-30M400 594q-10-16 2-30" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" /></g>;
const Plant = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}><path d="M0 0q-44-30-40-96 42 22 40 96M0 0q44-30 46-108Q2-78 0 0M0 0q-8-70 6-134 20 66-6 134" fill="#2f7d69" /><path d="M-34 0h68l-9 66h-50z" fill={RED} /></g>;

const ART = {
  city: <>
    <rect x="50" y="80" width="370" height="420" rx="6" fill={PALE} /><rect x="66" y="96" width="338" height="388" fill={SAGE} /><circle cx="320" cy="180" r="34" fill={GOLD} />
    <path d="M66 484V330h54v-70h46v54h40V200h64v110h38v-46h50v80h46v140z" fill={LEAF} /><path d="M66 484v-70h62v-46h52v66h60v-86h56v60h50v-34h58v110z" fill="#3f8471" />
    {[[92, 440], [148, 398], [148, 430], [262, 378], [262, 410], [370, 420], [222, 230], [222, 262], [246, 230]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="12" height="16" fill="#f6dfae" />)}
    <path d="M235 96v388" stroke={PALE} strokeWidth="10" /><Plant x={110} y={560} /><Mug x={310} />
  </>,
  work: <>
    <Window /><rect x="318" y="150" width="104" height="8" fill={DARKWOOD} /><path d="M330 92h16v58h-16zM350 100h14v50h-14zM368 86h18v64h-18z" fill={RED} /><path d="M350 100h14v50h-14z" fill={GOLD} />
    <rect x="96" y="420" width="250" height="170" rx="12" fill={INK} /><rect x="108" y="432" width="226" height="146" rx="4" fill="#e9f2ef" /><path d="M70 590h302l22 34H48z" fill="#33443e" /><rect x="128" y="456" width="90" height="12" rx="3" fill={LEAF} /><path d="M128 484h150M128 504h120" stroke="#b9cdc6" strokeWidth="8" /><path d="M236 560v-26h16v26zM262 560v-42h16v42zM288 560v-60h16v60z" fill="#2f7d69" /><Mug y={584} x={368} />
  </>,
  home: <>
    <Window x={40} /><path d="M360 110v150" stroke={INK} strokeWidth="5" /><path d="M312 310l22-60h54l22 60z" fill={GOLD} />
    <rect x="70" y="420" width="330" height="150" rx="34" fill="#2f7d69" /><rect x="40" y="480" width="74" height="140" rx="26" fill="#26695a" /><rect x="356" y="480" width="74" height="140" rx="26" fill="#26695a" /><rect x="100" y="530" width="270" height="76" rx="12" fill="#3f9480" /><rect x="132" y="452" width="76" height="72" rx="10" fill={GOLD} transform="rotate(-8 170 488)" /><rect x="272" y="456" width="72" height="68" rx="10" fill={RED} transform="rotate(7 308 490)" />
    <path d="M70 620v26M400 620v26" stroke={INK} strokeWidth="10" /><ellipse cx="235" cy="720" rx="150" ry="30" fill="#e9d9c5" />
  </>,
  friday: <>
    <rect width="470" height="610" fill="#1f4a40" /><path d="M0 110q118 80 235 20t235 0" fill="none" stroke="#dfeae6" strokeWidth="3" />{[40, 110, 180, 250, 320, 390, 440].map((x, i) => <circle key={x} cx={x} cy={[134, 158, 160, 138, 118, 120, 126][i]} r="10" fill={GOLD} />)}
    <circle cx="350" cy="260" r="40" fill="#f3e9cf" /><circle cx="366" cy="250" r="34" fill="#1f4a40" /><path d="M0 610V470h60v-50h70v70h60v-100h60v120h70v-60h70v80h80v80z" fill="#17382f" />
    <ellipse cx="205" cy="640" rx="150" ry="40" fill="#fff" /><ellipse cx="205" cy="632" rx="124" ry="31" fill={GOLD} /><ellipse cx="205" cy="630" rx="106" ry="24" fill="#f0cd78" />{[[160, 624], [210, 640], [250, 622], [200, 616]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="16" ry="7" fill={RED} />)}<path d="M205 630 110 646M205 630l96 18M205 630l8-24" stroke={DARKWOOD} strokeWidth="2" /><path d="M378 540h56l-6 116h-44z" fill="#cfe5de" /><path d="M381 580h50l-4 76h-42z" fill={RED} opacity=".85" />
  </>,
  sale: <>
    <Window x={40} /><g transform="rotate(8 360 220)"><path d="M310 150h90a10 10 0 0 1 10 10v130a10 10 0 0 1-10 10h-90a10 10 0 0 1-10-10V160a10 10 0 0 1 10-10" fill={RED} /><circle cx="355" cy="172" r="7" fill="#d5e6e0" /><path d="M335 270l42-66" stroke="#fff" strokeWidth="8" strokeLinecap="round" /><circle cx="338" cy="214" r="10" fill="none" stroke="#fff" strokeWidth="7" /><circle cx="374" cy="260" r="10" fill="none" stroke="#fff" strokeWidth="7" /></g>
    <path d="M80 560h310v112H80z" fill={GOLD} /><path d="M66 532h338v36H66z" fill="#c78b24" /><path d="M120 532q-4-64 14-92 40 34 84 20 26 40 92 46 34 4 34 26z" fill="#fff" /><path d="M120 532q-2-26 0-44 60 20 104 26 60 8 118 4 2 8 2 14z" fill="#2f7d69" /><path d="M182 470l20 26M206 464l18 28M230 474l14 24" stroke={INK} strokeWidth="5" strokeLinecap="round" /><path d="M112 520h236v14H112z" fill={PALE} />
  </>,
  weekend: <>
    <rect x="40" y="90" width="390" height="330" rx="34" fill={PALE} /><clipPath id="train"><rect x="58" y="108" width="354" height="294" rx="22" /></clipPath><g clipPath="url(#train)"><rect x="58" y="108" width="354" height="294" fill="#bfe0d6" /><circle cx="330" cy="180" r="32" fill={GOLD} /><path d="M20 340l110-130 70 80 70-100 160 170v60H20z" fill={LEAF} /><path d="M20 370q120-60 220-10t220-20v80H20z" fill="#2f7d69" /></g><path d="M40 440h390" stroke={PALE} strokeWidth="14" />
    <path d="M190 470q0-46 45-46t45 46" fill="none" stroke={INK} strokeWidth="12" /><rect x="135" y="462" width="200" height="226" rx="50" fill={RED} /><rect x="160" y="580" width="150" height="90" rx="18" fill="#a83f2c" /><path d="M160 606h150" stroke="#f3d9d3" strokeWidth="5" /><path d="M150 540h170" stroke="#f3d9d3" strokeWidth="5" /><rect x="352" y="600" width="50" height="88" rx="10" fill="#2f7d69" /><rect x="364" y="582" width="26" height="20" rx="4" fill={INK} />
  </>,
  phone: <>
    <Window /><rect x="325" y="110" width="96" height="104" rx="6" fill="#fff" /><path d="M331 110h84a6 6 0 0 1 6 6v22h-96v-22a6 6 0 0 1 6-6" fill={RED} /><text x="373" y="190" textAnchor="middle" fontWeight="700" fontSize="50" fill={INK}>25</text>
    <g transform="rotate(-9 235 540)"><rect x="150" y="390" width="172" height="318" rx="24" fill={INK} /><rect x="161" y="404" width="150" height="290" rx="14" fill="#e9f2ef" /><path d="M311 440 250 500l-34-16-55 40M250 500l14 58 47 26M264 558l-40 60-63 14M224 618l20 76M216 484l-10-80" fill="none" stroke={INK} strokeWidth="3" strokeLinejoin="round" /></g><Mug y={564} />
  </>,
  bills: <>
    <Window x={210} /><path d="M50 150h110v8H50z" fill={DARKWOOD} /><Plant x={104} y={84} />
    <g transform="rotate(-6 180 560)"><path d="M96 400h170v290l-17-12-17 12-17-12-17 12-17-12-17 12-17-12-17 12-17-12-17 12z" fill="#fff" /><path d="M120 440h80M120 474h122M120 502h122M120 530h122" stroke="#b9cdc6" strokeWidth="9" /><path d="M120 566h122" stroke={INK} strokeWidth="4" /><text x="120" y="620" fontWeight="700" fontSize="42" fill={INK}>₹</text><path d="M160 606h80" stroke={RED} strokeWidth="14" /></g>
    <rect x="300" y="520" width="120" height="170" rx="14" fill={INK} /><rect x="314" y="536" width="92" height="36" rx="5" fill={SAGE} />{[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={314 + c * 33} y={586 + r * 33} width="26" height="25" rx="5" fill={r === 2 && c === 2 ? GOLD : "#dfeae6"} />))}
  </>,
  jar: <>
    <Window x={40} /><Plant x={390} y={544} /><path d="M140 440h170v30q26 14 26 50v130q0 40-40 40H154q-40 0-40-40V520q0-36 26-50z" fill="#eef7f4" opacity=".92" /><path d="M118 590q50-16 108 0t106-4v64q0 36-36 36H154q-36 0-36-36z" fill={GOLD} /><rect x="130" y="414" width="190" height="34" rx="8" fill="#2f7d69" />{[[160, 616], [212, 640], [266, 614], [300, 650], [170, 660]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="17" fill="#f0cd78" stroke="#c78b24" strokeWidth="4" />)}
  </>,
  road: <>
    <rect width="470" height="828" fill="#cfe5de" /><circle cx="340" cy="190" r="48" fill={GOLD} /><path d="M0 440l120-150 90 100 90-130 170 190v378H0z" fill={LEAF} /><path d="M0 520q140-70 250-10t220-20v338H0z" fill="#2f7d69" /><path d="M120 828q10-150 130-180t20-90q-90-30-30-66" fill="none" stroke="#f0e6d6" strokeWidth="44" strokeLinecap="round" /><path d="M240 500V400" stroke={INK} strokeWidth="6" /><path d="M243 402h84l-20 25 20 25h-84z" fill={RED} />
  </>,
  gift: <>
    <Window x={40} /><Plant x={390} y={544} /><rect x="96" y="440" width="270" height="180" rx="10" fill={PALE} /><path d="M96 450l135 100 135-100" fill="none" stroke="#b9cdc6" strokeWidth="8" /><path d="M150 380h162v110l-81 62-81-62z" fill="#2f7d69" /><circle cx="231" cy="440" r="34" fill="#9dc9bb" /><text x="231" y="456" textAnchor="middle" fontWeight="700" fontSize="44" fill={INK}>₹</text><path d="M96 460l135 100 135-100v150a10 10 0 0 1-10 10H106a10 10 0 0 1-10-10z" fill="#fff" />
  </>,
  rain: <>
    <rect x="50" y="80" width="370" height="430" rx="6" fill={PALE} /><rect x="66" y="96" width="338" height="398" fill="#8fb9ad" /><path d="M120 240a44 44 0 0 1 14-86 62 62 0 0 1 118-6 48 48 0 0 1 74 42 28 28 0 0 1 0 50z" fill="#eef5f2" />{[[130, 280], [180, 310], [230, 276], [280, 320], [330, 284], [156, 370], [214, 390], [270, 370], [330, 400]].map(([x, y]) => <path key={`${x}${y}`} d={`M${x} ${y}l-10 34`} stroke="#eef5f2" strokeWidth="6" strokeLinecap="round" />)}<path d="M66 494v-60q90-50 170-10t168-20v90z" fill={LEAF} /><Mug x={300} /><Plant x={120} y={560} />
  </>,
} as const;
export type Drawing = keyof typeof ART;

/** Tall beside the question on a wide screen, and a strip above it on a phone. */
export default function Art({ of }: { of: Drawing }) {
  const inside = <>{of !== "road" && <><rect width="470" height="828" fill="#d5e6e0" /><rect y="610" width="470" height="218" fill={WOOD} /><rect y="610" width="470" height="12" fill={DARKWOOD} /></>}{ART[of]}</>;
  return (
    <div className="art" aria-hidden="true">
      <svg className="tall" viewBox="0 0 470 828" preserveAspectRatio="xMidYMax slice">{inside}</svg>
      <svg className="strip" viewBox="0 385 470 325" preserveAspectRatio="xMidYMid slice">{inside}</svg>
    </div>
  );
}
