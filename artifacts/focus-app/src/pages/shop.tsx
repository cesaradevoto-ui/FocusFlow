import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Sparkles } from "lucide-react";
import { useCoins } from "@/contexts/coins";
import { useTheme } from "@/contexts/theme";
import { useMusic, THEME_DEFAULT_ID } from "@/contexts/music";
import { useToast } from "@/hooks/use-toast";
import { SHOP_ITEMS, themeIdFromItemId, type ShopItem } from "@/lib/shopItems";

function CoinCost({ cost }: { cost: number }) {
  if (cost === 0) return <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">Free</span>;
  return (
    <span className="flex items-center gap-1 text-sm font-semibold text-amber-700 dark:text-amber-300">
      <span className="h-3.5 w-3.5 rounded-full bg-amber-400 border-2 border-amber-500 shrink-0" aria-hidden />
      {cost}
    </span>
  );
}

function ShopItemCard({ item }: { item: ShopItem }) {
  const { coins, ownedItems, purchase } = useCoins();
  const { activeTheme, setActiveTheme } = useTheme();
  const { activeTrackId, setActiveTrackId } = useMusic();
  const { toast } = useToast();
  const [buying, setBuying] = useState(false);

  const themeId = themeIdFromItemId(item.id);
  const isThemeItem = item.category === "theme";
  const isMusicItem = item.category === "music";

  const owned = item.cost === 0 || ownedItems.includes(item.id);
  const isActiveTheme = themeId !== null && activeTheme === themeId;
  const isActiveTrack = isMusicItem && activeTrackId === item.id;
  const canAfford = coins >= item.cost;

  const handleBuy = async () => {
    setBuying(true);
    try {
      await purchase(item.id, item.cost);
      toast({ title: `${item.label} unlocked! 🎉`, description: "It's yours forever." });
      if (themeId) setActiveTheme(themeId);
      if (isMusicItem) setActiveTrackId(item.id);
    } catch {
      toast({
        title: "Purchase failed",
        description: "Something went wrong — your coins were not spent.",
        variant: "destructive",
      });
    } finally {
      setBuying(false);
    }
  };

  const isActive = isActiveTheme || isActiveTrack;

  return (
    <Card
      className={`border-border/50 shadow-sm transition-all ${isActive ? "ring-2 ring-primary" : ""}`}
      data-testid={`shop-item-${item.id}`}
    >
      <CardContent className="p-5 flex flex-col gap-3 h-full">
        <div className="flex items-start justify-between gap-2">
          {item.previewImage ? (
            <div className="h-16 w-24 rounded-xl overflow-hidden shrink-0 border border-border/50">
              <img src={item.previewImage} alt={item.label} className="h-full w-full object-cover" draggable={false} />
            </div>
          ) : (
            <div className="h-14 w-14 rounded-xl bg-muted flex items-center justify-center text-3xl shrink-0">
              {item.preview}
            </div>
          )}
          {owned && !item.stub && (
            <Badge variant="secondary" className="gap-1" data-testid={`badge-owned-${item.id}`}>
              <Check className="h-3 w-3" /> Owned
            </Badge>
          )}
          {item.stub && <Badge variant="outline">Coming soon</Badge>}
        </div>
        <div className="flex-1">
          <h3 className="font-semibold">{item.label}</h3>
          <p className="text-sm text-muted-foreground">{item.description}</p>
        </div>
        <div className="flex items-center justify-between gap-2">
          <CoinCost cost={item.cost} />
          {item.stub ? (
            <Button size="sm" variant="outline" disabled>
              Coming soon
            </Button>
          ) : owned && isThemeItem && themeId ? (
            <Button
              size="sm"
              variant={isActiveTheme ? "secondary" : "default"}
              disabled={isActiveTheme}
              onClick={() => setActiveTheme(themeId)}
              data-testid={`button-activate-${item.id}`}
            >
              {isActiveTheme ? "Active" : "Activate"}
            </Button>
          ) : owned && isMusicItem ? (
            <Button
              size="sm"
              variant={isActiveTrack ? "secondary" : "default"}
              disabled={isActiveTrack}
              onClick={() => setActiveTrackId(item.id)}
              data-testid={`button-activate-${item.id}`}
            >
              {isActiveTrack ? "Playing" : "Play"}
            </Button>
          ) : owned ? (
            <Button size="sm" variant="secondary" disabled>
              Owned
            </Button>
          ) : (
            <Button
              size="sm"
              disabled={!canAfford || buying}
              onClick={handleBuy}
              data-testid={`button-buy-${item.id}`}
            >
              {buying ? "Buying…" : canAfford ? "Buy" : "Not enough coins"}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function Section({ title, items }: { title: string; items: ShopItem[] }) {
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-medium tracking-tight">{title}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => (
          <ShopItemCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}

export default function Shop() {
  const themes = SHOP_ITEMS.filter((i) => i.category === "theme");
  const music = SHOP_ITEMS.filter((i) => i.category === "music");
  const avatar = SHOP_ITEMS.filter((i) => i.category === "avatar");

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-10"
    >
      <div>
        <h1 className="text-3xl font-semibold tracking-tight mb-2 flex items-center gap-2">
          Cosmetics <Sparkles className="h-6 w-6 text-amber-500" />
        </h1>
        <p className="text-muted-foreground">
          Spend the coins you've earned on cozy new vibes for your workspace.
        </p>
      </div>

      <Section title="Themes" items={themes} />
      <Section title="Music" items={music} />
      <Section title="Avatar & Pets" items={avatar} />
    </motion.div>
  );
}
