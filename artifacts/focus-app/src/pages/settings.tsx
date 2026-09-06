import { motion } from "framer-motion";
import { Music, Music2, Settings as SettingsIcon, Volume2, VolumeX } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { useMusic } from "@/contexts/music";

export default function SettingsPage() {
  const {
    isPlaying: musicPlaying,
    isReady: musicReady,
    toggle: toggleMusic,
    availableTracks,
    activeTrackId,
    setActiveTrackId,
    volume,
    setVolume,
  } = useMusic();

  const activeTrack = availableTracks.find((track) => track.id === activeTrackId) ?? availableTracks[0];
  const volumePercent = Math.round(volume * 200);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-2xl mx-auto space-y-8"
    >
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-2">
          <SettingsIcon className="h-7 w-7 text-primary" />
          Settings
        </h1>
        <p className="text-muted-foreground">Customize your FocusFlow experience.</p> 
      </div>

      <Card className="border-border/50 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Music2 className="h-5 w-5 text-primary" />
            Ambient music
          </CardTitle>
          <CardDescription>Choose a track and adjust its volume while you focus.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <Button
              onClick={toggleMusic}
              variant={musicPlaying ? "default" : "outline"}
              className="gap-2 sm:w-36"
              disabled={!musicReady}
              aria-label={musicPlaying ? "Pause ambient music" : "Play ambient music"}
            >
              {musicPlaying ? <  Music2 className="h-4 w-4" /> : <Music className="h-4 w-4" />}
              {musicPlaying ? "Pause music" : "Play music"}
            </Button>
            <Select value={activeTrackId} onValueChange={setActiveTrackId}>
              <SelectTrigger className="flex-1" aria-label="Select ambient track">
                <SelectValue>
                  {activeTrack?.isThemeDefault ? "Theme default" : activeTrack?.label}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {availableTracks.map((track) => (
                  <SelectItem key={track.id} value={track.id}>
                    {track.isThemeDefault ? "Theme default" : track.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-medium">
                {volumePercent === 0 ? <VolumeX className="h-4 w-4 text-muted-foreground" /> : <Volume2 className="h-4 w-4 text-primary" />}
                Music volume
              </div>
              <span className="text-sm tabular-nums text-muted-foreground">{volumePercent}%</span>
            </div>
            <Slider
              value={[volumePercent]}
              onValueChange={(values) => setVolume((values[0] ?? 0) / 100)}
              min={0} 
              max={50}
              step={1}
              aria-label="Music volume"
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Off</span>
              <span>Maximum</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}