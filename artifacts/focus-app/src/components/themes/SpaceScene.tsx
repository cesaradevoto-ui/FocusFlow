import { useState } from "react";
import { Button } from "@/components/ui/button";
import spaceSceneUrl from "@/assets/themes/space-scene.jpg";
import evaAstronautUrl from "@/assets/themes/eva-astronaut.png";

/**
 * Space Station background — cel-shaded station scene with Earth behind and
 * the avatar visible through the window. "Go for a spacewalk" toggles an
 * animated EVA with the astronaut floating on a tether (no pet).
 */
export function SpaceScene({ showcase = false }: { showcase?: boolean }) {
  const [spacewalking, setSpacewalking] = useState(false);

  return (
    <>
      <div
        className="fixed inset-0 pointer-events-none overflow-hidden theme-scene"
        aria-hidden
        data-testid="scene-space"
      >
        <img
          src={spaceSceneUrl}
          alt=""
          className={`absolute inset-0 w-full h-full object-cover transition-transform duration-700 ${showcase ? "" : "scene-kenburns"}`}
          draggable={false}
        />

        {/* extra twinkling stars over the illustration */}
        {[
          ["12%", "12%", "0s"], ["30%", "6%", "1.2s"], ["48%", "16%", "0.5s"],
          ["66%", "8%", "2s"], ["82%", "20%", "0.8s"], ["55%", "38%", "1.6s"],
        ].map(([left, top, delay], i) => (
          <span
            key={i}
            className="absolute h-1 w-1 rounded-full bg-white/90 scene-twinkle"
            style={{ left, top, animationDelay: delay as string }}
          />
        ))}

        {/* EVA: astronaut floating on a tether */}
        {spacewalking && (
          <div className="absolute top-1/4 right-[12%] md:right-[20%] select-none" data-testid="spacewalk-eva">
            <svg className="absolute -right-24 -top-16 w-48 h-40 opacity-60" viewBox="0 0 192 160" fill="none">
              <path d="M192 0 C 140 30, 100 60, 40 110" stroke="white" strokeWidth="2" strokeDasharray="5 5" />
            </svg>
            <img
              src={evaAstronautUrl}
              alt=""
              className="w-24 md:w-40 scene-eva drop-shadow-[0_0_12px_rgba(120,160,255,0.5)]"
              draggable={false}
            />
          </div>
        )}

        {/* soft veil so app content stays readable */}
        <div className={`absolute inset-0 transition-opacity duration-700 ${showcase ? "opacity-0" : "opacity-100"}`}>
          <div className="absolute inset-0 bg-background/55 backdrop-blur-[1.5px]" />
          <div className="absolute inset-0 bg-gradient-to-b from-background/35 via-transparent to-background/30" />
        </div>
      </div>

      {/* Spacewalk toggle (interactive, so outside the pointer-events-none layer) */}
      <div className="fixed bottom-4 right-4 z-40">
        <Button
          size="sm"
          variant="secondary"
          className="rounded-full shadow-lg backdrop-blur-sm bg-slate-800/80 text-slate-100 hover:bg-slate-700/80 border border-slate-600"
          onClick={() => setSpacewalking((s) => !s)}
          data-testid="button-spacewalk"
        >
          {spacewalking ? "🛰️ Return to station" : "🧑‍🚀 Go for a spacewalk"}
        </Button>
      </div>
    </>
  );
}
