// createContext makes a shared box of data; useContext reads it; useState remembers the items.
import { createContext, useContext, useState, type PropsWithChildren } from 'react';

// The chest list, the starting treasures, and the shape of one treasure.
import { CHESTS, STARTING_TREASURES, type Treasure } from './treasures';

// Which item sits in which box: the box number points to the treasure inside it (empty boxes are left out).
export type SlotItems = Record<number, Treasure>;

// What happened when a QR code was scanned.
export type ChestResult =
  // The code matched a chest; newItems lists the treasures added (empty if the player had them all).
  | { found: true; newItems: Treasure[] }
  // The code was not one of the app's chests.
  | { found: false };

// Everything the tabs can read or do with the shared inventory.
type InventoryValue = {
  // Which treasure is in which box.
  slotItems: SlotItems;
  // Moves the item in box `from` to box `to`, swapping if `to` is taken.
  moveItem: (from: number, to: number) => void;
  // Opens the chest whose QR code says `code`, adding treasures the player doesn't have.
  openChest: (code: string) => ChestResult;
};

// The shared box itself; it starts empty (null) until InventoryProvider fills it.
const InventoryContext = createContext<InventoryValue | null>(null);

// Puts the starting treasures in the first boxes: treasure 0 in box 0, treasure 1 in box 1, and so on.
function startingSlotItems(): SlotItems {
  // Turns the list into box-number/treasure pairs, then into a lookup object.
  return Object.fromEntries(STARTING_TREASURES.map((treasure, index) => [index, treasure]));
}

// Holds the inventory for every tab inside it; it draws nothing of its own, so the user never sees it.
export function InventoryProvider({ children }: PropsWithChildren) {
  // Remembers which treasure is in which box; not saved, so it resets when the app restarts.
  const [slotItems, setSlotItems] = useState<SlotItems>(startingSlotItems);

  // Moves the item in box `from` to box `to`; if `to` already has an item, the two swap.
  function moveItem(from: number, to: number) {
    // Builds the new layout from the latest one, so quick moves never use stale data.
    setSlotItems((current) => {
      // Copies the layout so React sees a new object and redraws.
      const next = { ...current };
      // Remembers what was in the target box (may be nothing).
      const target = current[to];
      // Places the dragged item in the target box.
      next[to] = current[from];
      // If the target had an item, it moves into the dragged item's old box.
      if (target) next[from] = target;
      // Otherwise the old box is now empty.
      else delete next[from];
      // Hands back the updated layout.
      return next;
    });
  }

  // Opens a chest: adds each of its treasures the player doesn't already own, then reports what was added.
  function openChest(code: string): ChestResult {
    // Looks up the chest by the QR code's text, ignoring stray spaces around it.
    const chest = CHESTS[code.trim()];
    // No chest has that code: report it so the screen can say so.
    if (!chest) return { found: false };

    // The ids of every treasure already in the inventory.
    const ownedIds = new Set(Object.values(slotItems).map((treasure) => treasure.id));
    // Keeps only the chest's treasures the player doesn't have yet.
    const newItems = chest.filter((treasure) => !ownedIds.has(treasure.id));

    // Copies the layout so React sees a new object and redraws.
    const next = { ...slotItems };
    // Starts looking for empty boxes at the first box.
    let box = 0;
    // Places each new treasure in turn.
    for (const treasure of newItems) {
      // Skips past boxes that already hold something.
      while (next[box]) box++;
      // Puts the treasure in the first empty box found.
      next[box] = treasure;
    }
    // Saves the new layout, which the Inventory tab will show.
    setSlotItems(next);
    // Tells the Chest tab which treasures were added.
    return { found: true, newItems };
  }

  // Shares the items and actions with every tab inside, then draws those tabs unchanged.
  return (
    <InventoryContext.Provider value={{ slotItems, moveItem, openChest }}>
      {/* The tabs, drawn exactly as they would be without this wrapper. */}
      {children}
    </InventoryContext.Provider>
  );
}

// Lets any tab read and change the shared inventory.
export function useInventory() {
  // Reads the shared box.
  const value = useContext(InventoryContext);
  // Used outside InventoryProvider: fail loudly so the mistake is easy to find.
  if (!value) throw new Error('useInventory must be used inside InventoryProvider');
  // Hands back the items and actions.
  return value;
}
