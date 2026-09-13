import daySceneUrl from "@/assets/themes/day-scene.jpg";

/**
 * Sunny Day background — cel-shaded illustrated scene (avatar reclining in
 * a lawn chair, no pet) with a slow Ken Burns drift and a readability veil.
 */
export function DayScene({ showcase = false }: { showcase?: boolean }) {
  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden theme-scene"
      aria-hidden
      data-testid="scene-day"
    >
      <img
        src={daySceneUrl}
        alt=""
        className={`absolute inset-0 w-full h-full object-cover object-bottom transition-transform duration-700 ${showcase ? "" : "scene-kenburns"}`}
        draggable={false}
      />
      {/* soft veil so app content stays readable */}
      <div className={`absolute inset-0 transition-opacity duration-700 ${showcase ? "opacity-0" : "opacity-100"}`}>
        <div className="absolute inset-0 bg-background/55 backdrop-blur-[1.5px]" />
        <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-transparent to-background/30" />
      </div>
    </div>
  );
}
