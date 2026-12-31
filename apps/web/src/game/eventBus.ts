export interface GameEventMap {
  'scene:ready': { sceneKey: string };
  'plot:selected': { plotIndex: number };
  'npc:clicked': { npcId: string };
  'input:lock': { locked: boolean };
  'autofarm:plots': { plotIndices: number[] };
  'farm:fx': {
    kind: 'HARVEST' | 'PLANT' | 'CLEAR';
    plotIndex: number;
    cropId?: string | null;
    itemName?: string;
    quantity?: number;
    xpGained?: number;
  };
  'animal:fx': {
    kind: 'COLLECT' | 'FEED' | 'BUY';
    slotIndex: number;
    animalType: string;
    itemName?: string;
    quantity?: number;
    xpGained?: number;
  };
}

type EventKey = keyof GameEventMap;
type Listener<K extends EventKey> = (payload: GameEventMap[K]) => void;

class TypedGameEventBus {
  private listeners = new Map<EventKey, Set<Listener<never>>>();

  on<K extends EventKey>(event: K, listener: Listener<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as Listener<never>);
    return () => this.off(event, listener);
  }

  off<K extends EventKey>(event: K, listener: Listener<K>): void {
    this.listeners.get(event)?.delete(listener as Listener<never>);
  }

  emit<K extends EventKey>(event: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const listener of set) {
      (listener as Listener<K>)(payload);
    }
  }
}

export const gameEventBus = new TypedGameEventBus();
