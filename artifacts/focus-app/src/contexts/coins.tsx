import { createContext, useContext, useCallback, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetCoins, usePurchaseItem, getGetCoinsQueryKey } from "@workspace/api-client-react";

interface CoinsContextValue {
  coins: number;
  ownedItems: string[];
  isLoading: boolean;
  purchase: (itemId: string, cost: number) => Promise<void>;
  refreshCoins: () => void;
}

const CoinsContext = createContext<CoinsContextValue | null>(null);

export function CoinsProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { data, isLoading } = useGetCoins();
  const purchaseItem = usePurchaseItem();

  const refreshCoins = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: getGetCoinsQueryKey() });
  }, [queryClient]);

  const purchase = useCallback(
    async (itemId: string, cost: number) => {
      await purchaseItem.mutateAsync({ data: { itemId, cost } });
      refreshCoins();
    },
    [purchaseItem, refreshCoins]
  );

  return (
    <CoinsContext.Provider
      value={{
        coins: data?.coins ?? 0,
        ownedItems: data?.ownedItems ?? [],
        isLoading,
        purchase,
        refreshCoins,
      }}
    >
      {children}
    </CoinsContext.Provider>
  );
}

export function useCoins() {
  const ctx = useContext(CoinsContext);
  if (!ctx) throw new Error("useCoins must be used within CoinsProvider");
  return ctx;
}
