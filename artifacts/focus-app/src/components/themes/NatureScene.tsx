import natureSceneUrl from "@/assets/themes/nature-scene.jpg";

/**
 * Woodland Retreat background — cel-shaded forest scene (avatar under a
 * tree, no pet) with animated sun rays and a readability veil.
 */
export function NatureScene({ showcase = false }: { showcase?: boolean }) {
  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden theme-scene"
      aria-hidden
      data-testid="scene-nature"
    >
      <img
        src={natureSceneUrl}
        alt=""
        className={`absolute inset-0 w-full h-full object-cover transition-transform duration-700 ${showcase ? "" : "scene-kenburns"}`}
        draggable={false}
      />
      {/* extra shimmering light rays layered over the illustration */}
      <div className="absolute -top-10 left-1/4 w-40 md:w-64 h-72 md:h-96 bg-gradient-to-b from-yellow-100/40 to-transparent rotate-12 blur-2xl scene-ray" />
      <div className="absolute -top-10 left-1/2 w-32 md:w-52 h-64 md:h-80 bg-gradient-to-b from-amber-100/30 to-transparent -rotate-6 blur-2xl scene-ray" style={{ animationDelay: "-4s" }} />
      {/* soft veil so app content stays readable */}
      <div className={`absolute inset-0 transition-opacity duration-700 ${showcase ? "opacity-0" : "opacity-100"}`}>
        <div className="absolute inset-0 bg-background/55 backdrop-blur-[1.5px]" />
        <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-transparent to-background/30" />
      </div>
    </div>
  );
}
