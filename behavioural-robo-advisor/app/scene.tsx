/** The street behind the questions. It is drawn from the answers, so it fills up as you go. */
import { memo } from "react";
import type { Topic } from "../lib/questions";
import type { Answer } from "../lib/types";

const INK = "#241536";
const COLORS = ["#d9432b", "#5a2a8a", "#0a86a0", "#d19a00", "#b8478f", "#2f7d4f"];
export type Sky = "morning" | "evening" | "night";

const Person = ({ x, y = 332, c = 0, s = 1 }: { x: number; y?: number; c?: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-8 0 L-6 -24 Q0 -31 6 -24 L8 0 Z" fill={COLORS[c % COLORS.length]} />
    <circle cy="-34" r="6.5" fill="#8a5a3c" />
    <path d="M-6.5 -35 a6.5 6.5 0 0 1 13 0 q-6 -4 -13 0" fill={INK} />
  </g>
);
const Wheel = ({ x, r = 11 }: { x: number; r?: number }) => <g><circle cx={x} cy={-r} r={r} fill={INK} /><circle cx={x} cy={-r} r={r / 2.6} fill="#e9dff0" /></g>;
function Scooter({ box, color = "#d9432b", rider }: { box?: boolean; color?: string; rider?: number }) {
  return (
    <g>
      {rider !== undefined && <g transform="translate(-6 -18)"><Person x={0} y={0} c={rider} /></g>}
      <path d="M-38 -14 Q-38 -34 -20 -34 L4 -34 L8 -16 L22 -16 L30 -48" fill="none" stroke={color} strokeWidth="11" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M24 -50 h14" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      {box && <rect x="-46" y="-66" width="30" height="30" rx="3" fill="#ffc53d" stroke={INK} strokeWidth="2.5" />}
      <Wheel x={-28} /><Wheel x={30} />
    </g>
  );
}
const Motorcycle = () => (
  <g>
    <path d="M-34 -16 L-10 -24 L14 -24 L32 -16 M14 -24 L22 -46 h12" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M-34 -36 H-6 Q0 -46 14 -42 L18 -30 H-6 Z" fill="#0b6a5a" stroke={INK} strokeWidth="2" />
    <Wheel x={-34} r={15} /><Wheel x={34} r={15} />
  </g>
);
function Shop({ w = 110, name = "#d9432b", open = true }: { w?: number; name?: string; open?: boolean }) {
  const strips = Math.round(w / 14);
  return (
    <g>
      <rect x={-w / 2} y="-96" width={w} height="96" fill="#fff3d6" stroke={INK} strokeWidth="2.5" />
      <rect x={-w / 2 + 8} y="-62" width={w - 16} height="62" fill={open ? "#7a3f1d" : "#a99db3"} />
      {open && [0, 1, 2].map((r) => Array.from({ length: Math.floor((w - 24) / 12) }, (_, i) => <rect key={`${r}${i}`} x={-w / 2 + 13 + i * 12} y={-56 + r * 17} width="8" height="11" rx="2" fill={COLORS[(i + r * 2) % 6]} />))}
      {Array.from({ length: strips }, (_, i) => <path key={i} d={`M${-w / 2 + (i * w) / strips} -84 h${w / strips} v18 q${-w / strips / 2} 9 ${-w / strips} 0 z`} fill={i % 2 ? "#fff" : name} />)}
      <rect x={-w / 2} y="-112" width={w} height="26" rx="3" fill={name} stroke={INK} strokeWidth="2.5" />
      <path d={`M${-w / 4} -99 h${w / 2}`} stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeDasharray="12 9" />
    </g>
  );
}
const Van = ({ color }: { color: string }) => (
  <g><rect x="-46" y="-52" width="58" height="42" rx="3" fill={color} stroke={INK} strokeWidth="2.5" /><path d="M12 -44 h18 l14 20 v14 H12 Z" fill="#fff3d6" stroke={INK} strokeWidth="2.5" /><Wheel x={-26} /><Wheel x={26} /></g>
);
const Tree = ({ s = 1 }: { s?: number }) => <g transform={`scale(${s})`}><path d="M-4 0 L-3 -50 h6 L4 0 Z" fill="#7a4a24" /><circle cy="-66" r="27" fill="#2f7d4f" /><circle cx="-19" cy="-54" r="17" fill="#3b9160" /><circle cx="19" cy="-54" r="17" fill="#27693f" /></g>;

function Work({ kind }: { kind: number }) {
  if (kind === 0) return <g transform="translate(338 334)"><Scooter box color="#d9432b" rider={2} /></g>;
  if (kind === 1) return <g transform="translate(338 332)"><Shop /><Person x={72} y={2} c={1} /></g>;
  if (kind === 2) return (
    <g transform="translate(338 332)"><path d="M-60 0 V-86 H60 V0" fill="none" stroke={INK} strokeWidth="5" /><rect x="-68" y="-98" width="136" height="16" rx="4" fill="#0a86a0" /><rect x="-46" y="-24" width="92" height="7" fill="#7a4a24" /><Person x={-26} y={0} c={4} /><Person x={4} y={0} c={2} /><Person x={36} y={0} c={3} /></g>
  );
  return (
    <g transform="translate(338 332)"><rect x="-58" y="-168" width="116" height="168" fill="#0a86a0" stroke={INK} strokeWidth="2.5" />{Array.from({ length: 20 }, (_, i) => <rect key={i} x={-46 + (i % 4) * 25} y={-156 + Math.floor(i / 4) * 24} width="17" height="14" fill={i % 3 ? "#d9eff2" : "#ffc53d"} />)}<rect x="-14" y="-34" width="28" height="34" fill={INK} /><Person x={78} y={2} c={1} /></g>
  );
}
function Near({ goal, size, style }: { goal: number; size?: number; style?: number }) {
  if (goal === 0) {
    const crowd = [8, 16, 30, 46][size ?? 1];
    const w = [92, 124, 156][style ?? 1];
    const bulbs = Array.from({ length: 13 }, (_, i) => ({ x: -w + (i * w) / 6, y: -118 + 14 * Math.sin((i / 12) * Math.PI * 3) ** 2 }));
    return (
      <g transform="translate(585 330)">
        <path d={`M${-w} 0 V-108 M${w} 0 V-108`} stroke="#7a4a24" strokeWidth="5" />
        {bulbs.map((b, i) => <circle key={i} cx={b.x} cy={b.y} r="4.5" className="bulb" style={{ animationDelay: `${(i % 4) * 0.3}s` }} />)}
        <path d="M-52 0 V-76 Q0 -128 52 -76 V0" fill="#fff3d6" stroke="#d9432b" strokeWidth="6" />
        <path d="M-52 -76 q13 16 26 0 q13 16 26 0 q13 16 26 0 q13 16 26 0" fill="#ffc53d" stroke="#d19a00" strokeWidth="2" />
        {(style ?? 0) === 2 && <path d="M0 -100 v22 m-14 0 h28 m-28 0 v7 m14 -7 v9 m14 -9 v7" stroke="#d19a00" strokeWidth="3.5" fill="none" />}
        <Person x={-11} y={-4} c={0} s={1.15} /><Person x={13} y={-4} c={3} s={1.15} />
        {Array.from({ length: crowd }, (_, i) => {
          const row = i % 3;
          const side = i % 2 ? 1 : -1;
          return <g key={i} className="cheer" style={{ animationDelay: `${(i * 0.37) % 1.6}s` }}><Person x={side * (62 + Math.floor(i / 2) * 5.4)} y={8 + row * 6} c={i} s={0.72} /></g>;
        })}
      </g>
    );
  }
  if (goal === 1)
    return <g transform="translate(585 336) scale(1.5)">{size === 3 ? <Motorcycle /> : <Scooter color={size === 0 ? "#5a2a8a" : "#0a86a0"} box={size === 2} />}<path d="M18 -44 q8 22 18 0" fill="none" stroke="#ffc53d" strokeWidth="5" strokeDasharray="1 6" strokeLinecap="round" /></g>;
  if (goal === 2)
    return size === 0
      ? <g transform="translate(585 334)"><path d="M-44 -34 h88 l-8 22 h-72 z" fill="#d9432b" stroke={INK} strokeWidth="2.5" /><path d="M-40 -34 V-84 M40 -34 V-84" stroke={INK} strokeWidth="4" /><path d="M-54 -84 q54 -32 108 0 z" fill="#ffc53d" stroke={INK} strokeWidth="2.5" /><Wheel x={-24} /><Wheel x={24} /><Person x={66} y={0} c={2} /></g>
      : <g transform="translate(585 332)"><Shop w={size === 2 ? 190 : 120} name="#5a2a8a" /><path d={`M${size === 2 ? -95 : -60} -84 q${size === 2 ? 95 : 60} 34 ${size === 2 ? 190 : 120} 0`} fill="none" stroke="#ffc53d" strokeWidth="6" strokeDasharray="1 8" strokeLinecap="round" /></g>;
  return (
    <g transform="translate(585 334)">
      {size === 1 ? <g><rect x="-30" y="-94" width="46" height="94" rx="4" fill="#d9eff2" stroke={INK} strokeWidth="2.5" /><path d="M-30 -60 h46 M-22 -78 v10 M-22 -48 v16" stroke={INK} strokeWidth="3" /><Person x={-46} y={0} c={0} /><Person x={34} y={0} c={2} /></g>
        : size === 2 ? <g><path d="M-26 0 Q-38 -46 -8 -52 h16 Q38 -46 26 0 Z" fill="#7a3f1d" stroke={INK} strokeWidth="2.5" /><path d="M-12 -52 q12 -20 24 0" fill="none" stroke="#ffc53d" strokeWidth="5" /><circle cy="-24" r="8" fill="#ffc53d" /></g>
          : size === 3 ? <g transform="scale(1.35)"><path d="M-58 -10 v-18 q4 -6 22 -8 l14 -18 h34 l18 18 q26 2 28 10 v16 z" fill="#0a86a0" stroke={INK} strokeWidth="2.5" /><path d="M-32 -36 l10 -14 h12 v14 z M-4 -36 v-14 h14 l12 14 z" fill="#d9eff2" /><Wheel x={-32} /><Wheel x={34} /></g>
            : <g><rect x="-26" y="-44" width="52" height="44" fill="#d19a00" stroke={INK} strokeWidth="2.5" /><path d="M0 -44 V0 M-26 -26 h52" stroke="#fff3d6" strokeWidth="6" /><Person x={48} y={0} c={4} /></g>}
    </g>
  );
}
function Far({ goal, kind }: { goal: number; kind?: number }) {
  return (
    <g transform="translate(812 332)">
      {goal === 0 && kind === 0 && <g><rect x="-56" y="-150" width="112" height="150" fill="#ffd9a0" stroke={INK} strokeWidth="2.5" />{Array.from({ length: 12 }, (_, i) => <rect key={i} x={-44 + (i % 3) * 32} y={-138 + Math.floor(i / 3) * 34} width="22" height="19" fill={i === 4 ? "#ffc53d" : "#5a2a8a"} className={i === 4 ? "bulb" : ""} />)}</g>}
      {goal === 0 && kind !== 0 && <g><rect x="-58" y="-66" width="116" height="66" fill="#ffd9a0" stroke={INK} strokeWidth="2.5" /><path d="M-72 -64 L0 -114 L72 -64 Z" fill="#d9432b" stroke={INK} strokeWidth="2.5" /><rect x="-14" y="-42" width="28" height="42" fill="#5a2a8a" /><rect x="-46" y="-48" width="22" height="20" fill="#ffc53d" className="bulb" /><rect x="25" y="-48" width="22" height="20" fill="#ffc53d" className="bulb" />{kind === 2 && <path d="M70 0 V-108 M86 0 V-108 M70 -30 h16 M70 -56 h16 M70 -82 h16" stroke="#7a4a24" strokeWidth="4" />}</g>}
      {goal === 1 && <g><rect x="-70" y="-72" width="140" height="72" fill="#fff3d6" stroke={INK} strokeWidth="2.5" /><path d="M-82 -70 L0 -112 L82 -70 Z" fill="#5a2a8a" stroke={INK} strokeWidth="2.5" />{[-54, -28, 18, 44].map((x) => <rect key={x} x={x} y="-68" width="10" height="68" fill="#e3c790" />)}<g transform="translate(0 8)"><Person x={0} y={0} c={2} s={1.3} /><path d="M-17 -52 L0 -60 L17 -52 L0 -44 Z" fill={INK} /><path d="M15 -52 v12" stroke="#ffc53d" strokeWidth="3" /></g></g>}
      {goal === 2 && (kind === 2 ? <g transform="scale(1.15)"><g transform="translate(-54 0)"><Van color="#5a2a8a" /></g><g transform="translate(58 4)"><Van color="#d9432b" /></g></g> : kind === 1 ? <g><g transform="translate(-62 0)"><Shop w={104} name="#0b6a5a" /></g><g transform="translate(62 0)"><Shop w={104} name="#0b6a5a" /></g></g> : <Shop w={160} name="#0b6a5a" />)}
      {goal === 3 && <g><g transform="translate(-78 0)"><Tree s={1.3} /></g><g transform="translate(78 0)"><Tree s={1.3} /></g><g className="sway"><path d="M-74 -54 Q0 6 74 -54 Q0 -14 -74 -54 Z" fill="#d9432b" stroke={INK} strokeWidth="2" /><circle cx="-34" cy="-40" r="8" fill="#8a5a3c" /><path d="M-26 -34 Q4 -20 38 -34" stroke="#0a86a0" strokeWidth="11" strokeLinecap="round" fill="none" /></g></g>}
    </g>
  );
}
const TOWERS = [[0, 70, 210], [78, 54, 150], [140, 84, 250], [236, 60, 178], [470, 66, 236], [544, 48, 168], [668, 80, 262], [756, 56, 190], [940, 88, 226], [1036, 58, 274], [1102, 98, 188]];
const BLOCKS = [[0, 104, 112], [112, 84, 146], [204, 96, 100], [420, 92, 138], [520, 76, 104], [664, 100, 150], [772, 80, 112], [946, 104, 130], [1058, 142, 104]];
const HOUSES = [[30, 90, 52], [150, 74, 64], [430, 82, 56], [690, 90, 60], [1010, 84, 58], [1110, 78, 50]];

function Skyline({ place }: { place?: number }) {
  const windows = (x: number, w: number, h: number, gap: number) => Array.from({ length: Math.floor((w - 12) / gap) * Math.floor((h - 16) / 24) }, (_, i) => {
    const cols = Math.floor((w - 12) / gap);
    return (i * 7 + x) % 5 < 3 && <rect key={i} x={x + 9 + (i % cols) * gap} y={332 - h + 12 + Math.floor(i / cols) * 24} width="8" height="11" />;
  });
  return (
    <g className="skyline">
      <g className={place === 0 ? "on" : ""}>
        {TOWERS.map(([x, w, h]) => <g key={x}><rect x={x} y={332 - h} width={w} height={h} className="far" /><g className="lit">{windows(x, w, h, 16)}</g></g>)}
        <rect x="0" y="236" width="1200" height="11" fill="#6b5b7a" />{[60, 220, 380, 540, 700, 860, 1020, 1160].map((x) => <rect key={x} x={x} y="246" width="13" height="86" fill="#6b5b7a" />)}
        <g className="train"><rect y="206" width="230" height="30" rx="8" fill="#e9dff0" stroke={INK} strokeWidth="2" /><path d="M0 229 h230" stroke="#b8478f" strokeWidth="5" />{Array.from({ length: 9 }, (_, i) => <rect key={i} x={12 + i * 24} y="211" width="15" height="11" fill={INK} />)}</g>
      </g>
      <g className={place === 1 || place === undefined ? "on" : ""}>
        {BLOCKS.map(([x, w, h], i) => <g key={x}><rect x={x} y={332 - h} width={w} height={h} className="far" /><g className="lit">{windows(x, w, h, 20)}</g>{i % 2 === 0 && <g className="far"><rect x={x + 16} y={332 - h - 22} width="26" height="17" rx="3" /><path d={`M${x + 20} ${332 - h} v-8 h18 v8`} /></g>}</g>)}
      </g>
      <g className={place === 2 ? "on" : ""}>
        <path d="M0 332 Q160 180 330 262 T640 232 T940 250 T1200 214 V332 Z" className="far" opacity="0.55" />
        <path d="M560 332 V276 Q584 190 596 176 Q608 190 632 276 V332 Z M596 176 v-20 l16 6 l-16 6" className="far" />
        {HOUSES.map(([x, w, h]) => <g key={x}><rect x={x} y={332 - h} width={w} height={h} className="far" /><path d={`M${x - 10} ${332 - h} l${w / 2 + 10} -30 l${w / 2 + 10} 30 z`} fill="#b5533c" /><g className="lit"><rect x={x + 14} y={332 - h + 16} width="14" height="14" /></g></g>)}
        {[128, 262, 520, 668, 990, 1090].map((x, i) => <g key={x} transform={`translate(${x} 332)`}><Tree s={0.9 + (i % 3) * 0.15} /></g>)}
      </g>
    </g>
  );
}

function Scene({ answers, sky }: { answers: readonly Answer[]; sky: Sky }) {
  const at = (topic: Topic) => answers.find((a) => a.topic === topic)?.option;
  const near = at("short_goal");
  const far = at("long_goal");
  const work = at("phone");
  const level = at("month_end");
  const family = at("who_calls");
  const nearSize = [at("wedding_guests"), at("bike_use"), at("shop_size"), at("other_size")][near ?? 0];
  const farKind = [at("home_kind"), at("college_kind"), at("business_size"), undefined][far ?? 0];
  return (
    <svg className={`scene ${sky}`} viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="morning" x2="0" y2="1"><stop stopColor="#a9dde8" /><stop offset="1" stopColor="#fff1c9" /></linearGradient>
        <linearGradient id="evening" x2="0" y2="1"><stop stopColor="#b8478f" /><stop offset="1" stopColor="#ffb35c" /></linearGradient>
        <linearGradient id="night" x2="0" y2="1"><stop stopColor="#160b26" /><stop offset="1" stopColor="#4b2a78" /></linearGradient>
      </defs>
      {(["morning", "evening", "night"] as const).map((k) => <rect key={k} className="sky" style={{ opacity: sky === k ? 1 : 0 }} width="1200" height="420" fill={`url(#${k})`} />)}
      <g className="stars">{Array.from({ length: 34 }, (_, i) => <circle key={i} cx={(i * 211) % 1200} cy={12 + ((i * 67) % 150)} r={i % 4 ? 1.5 : 2.4} fill="#fff" />)}</g>
      <circle className="sun" r="38" fill="#ffc53d" />
      <circle className="moon" r="28" fill="#fff3d6" />
      <g className="kites" transform="translate(0 46)">
        <g className="kite" style={{ animationDuration: "7s" }}><path d="M430 88 l18 -24 l18 24 l-18 26 z" fill="#d9432b" /><path d="M448 114 q-14 60 -76 128" fill="none" stroke={INK} strokeWidth="1" /></g>
        <g className="kite" style={{ animationDuration: "9s" }}><path d="M742 62 l16 -22 l16 22 l-16 24 z" fill="#0b6a5a" /><path d="M758 86 q20 66 62 128" fill="none" stroke={INK} strokeWidth="1" /></g>
      </g>
      <Skyline place={at("place")} />
      <rect y="330" width="1200" height="90" className="ground" />
      <rect y="350" width="1200" height="70" fill="#53465f" />
      <path d="M0 385 h1200" stroke="#fff3d6" strokeWidth="4" strokeDasharray="34 26" />
      {work !== undefined && <g key={`w${work}`} className="rise"><Work kind={work} /></g>}
      {level !== undefined && (
        <g key={`l${level}`} className="rise" transform="translate(430 334)">
          <path d="M-16 0 Q-26 -18 -12 -32 Q0 -40 12 -32 Q26 -18 16 0 Z" fill="#c9693f" stroke={INK} strokeWidth="2" />
          <path d="M-7 -30 h14" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          {Array.from({ length: [5, 3, 1, 0][level] }, (_, i) => <circle key={i} className="coin" cx={(i % 2 ? 5 : -5) + i} cy={-46 - i * 10} r="6" fill="#ffc53d" stroke="#d19a00" strokeWidth="2" style={{ animationDelay: `${i * 0.2}s` }} />)}
        </g>
      )}
      {family !== undefined && <g key={`f${family}`} className="rise">{Array.from({ length: [5, 3, 1, 1][family] }, (_, i) => <Person key={i} x={236 - i * 21} y={338} c={i + 1} s={i % 3 === 2 ? 0.7 : 1} />)}</g>}
      {far !== undefined && <g key={`b${far}${farKind}`} className="rise"><Far goal={far} kind={farKind} /></g>}
      {near !== undefined && <g key={`a${near}${nearSize}${at("wedding_evening")}`} className="rise"><Near goal={near} size={nearSize} style={at("wedding_evening")} /></g>}
      <g className="cycle"><g transform="translate(0 378) scale(-0.8 0.8)"><path d="M-22 -14 L-6 -34 L16 -34 L24 -14 M-6 -34 L4 -14 L16 -34 M-10 -42 h10" fill="none" stroke="#0a86a0" strokeWidth="4" /><g transform="translate(-2 -34)"><Person x={0} y={0} c={4} /></g><Wheel x={-22} r={13} /><Wheel x={24} r={13} /></g></g>
      <g className="auto"><g transform="translate(0 412)"><path d="M-46 -12 V-44 Q-44 -72 -14 -72 H22 L44 -36 V-12 Z" fill="#2f7d4f" stroke={INK} strokeWidth="2.5" /><path d="M-46 -40 Q-44 -72 -14 -72 H22 L40 -42 Z" fill="#ffc53d" stroke={INK} strokeWidth="2.5" /><path d="M6 -62 H18 L30 -42 H6 Z M-34 -42 Q-32 -62 -14 -62 H-4 V-42 Z" fill={INK} /><Wheel x={-28} /><Wheel x={30} /></g></g>
    </svg>
  );
}
export default memo(Scene);
