"use client";

import { useEffect, useRef, useState } from "react";

const XP_KEY = "vocab_xp";
const RANKS = ["Çaylaq", "Kəşfiyyatçı", "Döyüşçü", "Usta", "Əfsanə"];
const MAX_HP = 3; // oyunçunun canı
const FOE_HP = 10; // rəqib 10 doğru cavaba yıxılır

const PAL={k:'#05060d',c:'#2c6e73',C:'#45c4b0',s:'#d9a47a',g:'#e8a84c',w:'#e9e6da',r:'#6b6f8c',R:'#474b68',e:'#ff5d5d'};
const HERO=['....kkkk........','...kCCCCk.....w.','..kCCCCCCk...ww.','..kCkkkkCk..ww..','..kCsksksk.ww...','..kCsssskkww....','...kkkkkkgw.....','..kcCCCcgsg.....','.kccCCCckg......','.kcckggkck......','.kck cCck.......','..k.kcck........','....kccck.......','...kck.kck......','...kkk.kkk......'];
const FOE=['....kkkkkkk.....','...krrrrrrrk....','...krekrrekk....','...krrrrrrRk....','.kkkkRRRRRkkkk..','krrrkrrrrrkrrRk.','krrRkrrggrrkrRk.','krRk.krggrk.kRk.','krrk.krrrrk.krk.','kRRk.kRRRRk.kRk.','.kk..krkkrk..kk.','....krrk.krrk...','....kRRk.kRRk...','...kkkkk.kkkkk..'];

function Sprite({ map, label }: { map: string[]; label: string }) {
  return (
    <svg viewBox={`0 0 16 ${map.length}`} role="img" aria-label={label}>
      {map.flatMap((row, y) =>
        [...row].map((c, x) => {
          const fill = PAL[c as keyof typeof PAL];
          return fill ? <rect key={`${x}-${y}`} x={x} y={y} width="1.03" height="1.03" fill={fill} /> : null;
        })
      )}
    </svg>
  );
}

function Sky() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    const box = (c: string, x: number, y: number, w: number, h: number) => {
      g.fillStyle = c;
      g.fillRect(x, y, w, h);
    };
['#0d1020','#141833','#1e2142','#33284a','#553347'].forEach((c,i)=>box(c,0,i*20,160,20));
for(let i=0;i<60;i++)box('#c9cbe0',i*47%160,i*29%55,1,1);
box('#f1d9a0',126,12,8,12);box('#f1d9a0',124,14,12,8);
([['#242242',58,.09],['#17172e',70,.15],['#0a0b17',84,.23]] as const).forEach(([c,y,f])=>{for(let x=0;x<160;x+=2){const t=y+Math.round(Math.sin(x*f)*7+Math.sin(x*f*2.7)*3);box(c,x,t,2,100-t)}});
  }, []);
  return <canvas ref={ref} className="sky" width={160} height={100} aria-hidden="true" />;
}

export default function Arena({ mood, name, turn = 0 }: { mood: "idle" | "happy" | "sad"; name?: string; turn?: number }) {
  // turn: eyni nəticə ardıcıl gələndə də yeni cavab sayılsın
  const signal = `${turn}:${mood}`;
  const [prev, setPrev] = useState(signal);
  const [battle, setBattle] = useState({ hp: MAX_HP, hits: 0, combo: 0 });
  const [xp, setXp] = useState<number | null>(null);

  useEffect(() => {
    let saved = 0;
    try {
      saved = Number(localStorage.getItem(XP_KEY)) || 0;
    } catch {}
    setXp(saved);
  }, []);

  useEffect(() => {
    if (xp === null) return;
    try {
      localStorage.setItem(XP_KEY, String(xp));
    } catch {}
  }, [xp]);

  // Hər yeni cavabda canları və xalı yenilə
  if (signal !== prev) {
    setPrev(signal);
    const over = battle.hp === 0 || battle.hits === FOE_HP;
    const base = over ? { hp: MAX_HP, hits: 0, combo: battle.combo } : battle; // yeni döyüş
    if (mood === "happy") {
      const combo = base.combo + 1;
      setBattle({ ...base, hits: base.hits + 1, combo });
      setXp((v) => (v ?? 0) + 10 + Math.min(combo - 1, 5) * 2);
    } else if (mood === "sad") {
      setBattle({ ...base, hp: base.hp - 1, combo: 0 });
    }
  }

  return (
    <>
      <Sky />
      {name !== undefined && (
        <>
          <div className="qhud flex justify-between gap-3">
            <span className="truncate text-amber-400">
              {name} · {RANKS[Math.min(RANKS.length - 1, Math.floor((xp ?? 0) / 200))]}
            </span>
            <span className="shrink-0">{xp ?? 0} XP</span>
          </div>
          <div className="flex justify-between">
            <div className="hp" role="img" aria-label={`Sənin canın: ${battle.hp}/${MAX_HP}`}>
              <i style={{ width: `${(battle.hp / MAX_HP) * 100}%`, background: "#45c4b0" }} />
            </div>
            <div className="hp" role="img" aria-label={`Rəqibin canı: ${FOE_HP - battle.hits}/${FOE_HP}`}>
              <i style={{ width: `${(1 - battle.hits / FOE_HP) * 100}%`, background: "#d0505a" }} />
            </div>
          </div>
        </>
      )}
      <div className={`arena ${mood}`}>
        <Sprite map={HERO} label="Qəhrəman" />
        <Sprite map={FOE} label="Daş nəhəng" />
      </div>
      {name !== undefined && (battle.hp === 0 || battle.hits === FOE_HP) && (
        <p role="status" className="text-center text-2xl text-amber-400">
          {battle.hp === 0 ? "Məğlubiyyət! Növbəti sözdə yeni döyüş." : "Qələbə! Rəqib yıxıldı."}
        </p>
      )}
    </>
  );
}
