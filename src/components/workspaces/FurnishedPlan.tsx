import type { DerivedProjectModel } from "@/lib/geometry/projectModel";
import type { FurnitureItem, RoomProgram, Wall } from "@/lib/model/types";

const scale = 56;
const finishes: Partial<Record<RoomProgram, string>> = {
  garden: "#83b478", carport: "url(#pavers)", bedroom: "url(#parquet)",
  bathroom: "#afc3cb", service: "#c8d3d6", circulation: "#f6efe3",
};

function Furniture({ item }: { item: FurnitureItem }) {
  const w = item.size.x * scale;
  const h = item.size.z * scale;
  const cat = item.category;
  const seat = cat === "seating";
  return (
    <g transform={`translate(${item.position.x * scale} ${-item.position.z * scale}) rotate(${item.rotationY * 180 / Math.PI})`}>
      <svg x={-w / 2} y={-h / 2} width={w} height={h} viewBox="0 0 100 100" preserveAspectRatio="none" stroke="#39474c" strokeOpacity={0.4} strokeWidth={1.6}>
        {item.catalogId === "timber_screen" ? (
          <g fill={item.colorHex} stroke="none">
            <rect width="100" height="100" fill="#e0bc8b" />
            {Array.from({ length: 25 }, (_, i) => <rect key={i} x={i * 4} width="2" height="100" />)}
          </g>
        ) : item.catalogId === "tv_console" ? (
          <>
            <rect width="100" height="100" rx="3" fill={item.colorHex} />
            <rect x="9" y="40" width="82" height="20" rx="2" fill="#16232b" />
            <path d="M10 39 H90" stroke="#92c3db" strokeOpacity="1" strokeWidth="5" />
          </>
        ) : item.catalogId === "kitchen_l" ? (
          <>
            <path d="M0 0 H30 V60 H100 V100 H0 Z" fill="#dbc19f" />
            <rect x="3" y="4" width="24" height="43" rx="3" fill="#c2cdd0" />
            <rect x="6" y="7" width="18" height="21" rx="3" fill="#f5f5ed" />
            <path d="M6 33 H24 M6 38 H24 M6 43 H24" />
            <rect x="59" y="63" width="33" height="31" rx="3" fill="#354049" />
            {[68, 83].map(x => <ellipse key={x} cx={x} cy="78" rx="6" ry="8" fill="#75818a" />)}
          </>
        ) : item.catalogId === "dining_table" ? (
          <>
            {[0, 75].flatMap(y => [10, 60].map(x =>
              <rect key={x + y} x={x} y={y} width="30" height="25" rx="5" fill="#fbf5e9" />
            ))}
            <rect x="1" y="26" width="98" height="48" rx="5" fill={item.colorHex} />
            {[36, 64].flatMap(y => [25, 75].map(x =>
              <ellipse key={x + y} cx={x} cy={y} rx="11" ry="9" fill="#fffdf7" />
            ))}
          </>
        ) : cat === "plant" ? (
          <g fill="#40734a">
            {Array.from({ length: 8 }, (_, i) => (
              <ellipse key={i} cx="50" cy="27" rx="15" ry="26" transform={`rotate(${45 * i} 50 50)`} fill={i % 2 ? "#4d8547" : "#316440"} />
            ))}
            <circle cx="50" cy="50" r="16" fill="#9cb667" />
          </g>
        ) : cat === "vehicle" ? (
          <>
            <rect x="3" y="1" width="94" height="98" rx="14" fill="#25343c" />
            <rect x="9" y="6" width="82" height="86" rx="10" fill="#a4b3bd" />
            <path d="M11 18 L89 18 L80 31 H20 Z M20 63 H80 L92 77 Q50 82 8 77 Z" fill="#1f303c" />
            <rect x="20" y="32" width="60" height="29" rx="6" fill="#c9d1d6" />
          </>
        ) : cat === "bed" ? (
          <>
            <rect width="100" height="100" rx="4" fill="#faf8f1" />
            {[5, 52].map(x => <rect key={x} x={x} y="4" width="43" height="19" rx="5" fill="#e2e6eb" />)}
            <rect y="29" width="100" height="71" rx="4" fill="#b8c9d7" />
            <rect y="34" width="100" height="10" fill="#dbe5e9" />
          </>
        ) : cat === "sanitary" ? (
          <>
            <rect x="15" y="2" width="70" height="24" rx="6" fill="white" />
            <ellipse cx="50" cy="55" rx="29" ry="35" fill="#fafafa" />
            <ellipse cx="50" cy="55" rx="18" ry="23" fill="#c7dce5" />
          </>
        ) : (
          <>
            <rect width="100" height="100" rx={seat ? 10 : 3} fill={seat ? "#8194a3" : item.colorHex} />
            {seat && [9, 51].map(x => <rect key={x} x={x} y="4" width="40" height="77" rx="6" fill="#b3c1c9" />)}
          </>
        )}
      </svg>
    </g>
  );
}

function Partition({ wall }: { wall: Wall }) {
  const dx = wall.end.x - wall.start.x;
  const dz = wall.end.z - wall.start.z;
  const length = Math.hypot(dx, dz) * scale;
  const thickness = Math.max(5, wall.thickness * scale);
  return (
    <g transform={`translate(${wall.start.x * scale} ${-wall.start.z * scale}) rotate(${-Math.atan2(dz, dx) * 180 / Math.PI})`}>
      <line x2={length} stroke="#47535e" strokeWidth={thickness} strokeLinecap="square" />
      {wall.openings.map(o => {
        const start = (o.offset - o.width / 2) * scale;
        const end = start + o.width * scale;
        return (
          <g key={o.id}>
            <line x1={start} x2={end} stroke={o.kind === "door" ? "#f4ede1" : "#a7d8ed"} strokeWidth={thickness + 1} />
            <line x1={start} x2={end} stroke="#567482" strokeDasharray={o.kind === "door" ? "3 3" : undefined} />
          </g>
        );
      })}
    </g>
  );
}

// Front at the bottom, as seen on the reference drawing. Use live project geometry.
export function FurnishedPlan({ derived }: { derived: DerivedProjectModel }) {
  const { site, levels } = derived.project;
  const floor = levels[0]!;
  const w = site.width * scale;
  const h = site.depth * scale;
  return (
    <svg role="img" aria-label={`Denah berperabot ${site.width}×${site.depth} m, jalan di bawah`}
      viewBox={`-48 ${-h - 30} ${w + 78} ${h + 90}`} className="w-full bg-[#f8f7f2]">
      <defs>
        <pattern id="soil" width="19" height="17" patternUnits="userSpaceOnUse">
          <rect width="19" height="17" fill="#b78e69" />
          <path d="M2 4 h1 M10 10 h2 M16 2 h1 M6 15 h1" stroke="#956d4f" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M4 9 h2 M10 3 h1 M16 13 h1" stroke="#d6b48b" strokeWidth="1.5" />
        </pattern>
        <pattern id="parquet" width="28" height="8" patternUnits="userSpaceOnUse">
          <rect width="28" height="8" fill="#d9c1a3" stroke="#ccb193" />
        </pattern>
        <pattern id="pavers" width="14" height="14" patternUnits="userSpaceOnUse">
          <rect width="14" height="14" fill="#a5afb5" stroke="#909ca5" />
        </pattern>
        <filter id="plan-shadow" x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="2" dy="4" stdDeviation="3" floodOpacity="0.27" />
        </filter>
      </defs>
      <rect y={-h} width={w} height={h} fill="#ebe5da" stroke="#7f898e" strokeWidth="2" />
      {floor.rooms.map(r => (
        <polygon key={r.id} points={r.polygon.map(p => `${p.x * scale},${-p.z * scale}`).join(" ")}
          fill={r.floorMaterialId === "soil" ? "url(#soil)" : finishes[r.program] ?? "#ebe5da"} />
      ))}
      <g filter="url(#plan-shadow)">
        {floor.furniture.map(f => <Furniture key={f.id} item={f} />)}
        {floor.walls.map(wall => <Partition key={wall.id} wall={wall} />)}
      </g>
      {floor.furniture.filter(f => f.catalogId === "timber_screen").map(f => (
        <text key={f.id} transform={`translate(${f.position.x * scale} ${-f.position.z * scale}) rotate(${f.rotationY * 180 / Math.PI})`}
          y={-8} textAnchor="middle" fontSize="11" fontWeight="600" fill="#774825">Sekat kayu</text>
      ))}
      {derived.floors[0]?.rooms.map(({ room, centroid }) => {
        const labelZ = room.program === "dining" ? Math.max(...room.polygon.map(p => p.z)) - 0.29 : centroid.z;
        const width = room.name.length * 7 + 12;
        return (
          <g key={room.id} transform={`translate(${centroid.x * scale} ${-labelZ * scale})`}>
            <rect x={-width / 2} y="-11" width={width} height="22" rx="5" fill="#101a21" fillOpacity={0.9} />
            <text textAnchor="middle" y="4.5" fontSize="13" fontWeight="600" fill="white">{room.name}</text>
          </g>
        );
      })}
      <path d={`M-12 0 h-10 V${-h} h10 M0 10 v9 H${w} v-9`} fill="none" stroke="#827764" />
      <g fontSize="14" fill="#554936" fontWeight="600" textAnchor="middle">
        <text transform={`translate(-29 ${-h / 2}) rotate(-90)`}>{site.depth} m</text>
        <text x={w / 2} y="39">{site.width} m · Depan</text>
      </g>
    </svg>
  );
}
