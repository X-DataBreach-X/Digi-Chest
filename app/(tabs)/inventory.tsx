// useState lets the grid remember how much space it was given; useRef keeps values between draws without redrawing.
import { useRef, useState } from 'react';
// Built-in React Native pieces used to build the screen, read sizes, and measure space.
import {
  // Moves the dragged item smoothly without redrawing the whole screen.
  Animated,
  // Draws the treasure pictures.
  Image,
  type LayoutChangeEvent,
  // Follows a finger or mouse while it is held down (works on phones and computers).
  PanResponder,
  // Tells which platform the app is running on (web, iOS, or Android).
  Platform,
  ScrollView,
  // Type for a style that may be a single style, a list of styles, or nothing.
  type StyleProp,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  // Type describing the style options a View accepts.
  type ViewStyle,
} from 'react-native';

// The rotatable 3D character shown in the Avatar panel.
import CharacterViewer from '../../components/CharacterViewer';
// Gives the screen the current light or dark colors.
import { useTheme } from '../../constants/theme';
// The starting treasures and the shape of one treasure.
import { STARTING_TREASURES, type Treasure } from '../../constants/treasures';

// Screens at least this wide get the side-by-side computer layout.
const WIDE_SCREEN_MIN_WIDTH = 768;
// On phones, the regular inventory shows at least this many boxes (rounded up to full rows).
// Raised from 36 to 100 so there is room for more items (computers scroll to reach the extra boxes).
const INVENTORY_SLOT_COUNT = 100;
// Width and height of each inventory box, in pixels.
const SLOT_SIZE = 96;
// Space between boxes, in pixels; also used when counting how many boxes fit.
const SLOT_GAP = 6;
// The four armor slots, listed top to bottom.
const ARMOR_SLOTS = ['Head', 'Chest', 'Legs', 'Feet'];
// Wardrobe spacing is measured in box sizes, so everything shrinks together on narrow screens.
// Space between the stacked armor boxes (0.125 of a box = 12px at full size).
const ARMOR_GAP_RATIO = 0.125;
// The one equal space between every side-by-side box in the row (36px at full size).
const ITEM_GAP_RATIO = 0.375;
// How far the arm boxes are raised above the hand boxes (about 38px at full size).
const ARM_RAISE_RATIO = 0.4;
// Total row width in box sizes: 5 boxes plus the 4 equal gaps between them.
const WARDROBE_ROW_UNITS = 5 + 4 * ITEM_GAP_RATIO;

// Which item sits in which box: the box number points to the treasure inside it (empty boxes are left out).
type SlotItems = Record<number, Treasure>;

// Puts the starting treasures in the first boxes: treasure 0 in box 0, treasure 1 in box 1, and so on.
function startingSlotItems(): SlotItems {
  // Turns the list into box-number/treasure pairs, then into a lookup object.
  return Object.fromEntries(STARTING_TREASURES.map((treasure, index) => [index, treasure]));
}

// The Inventory tab: avatar and the regular inventory.
export default function InventoryScreen() {
  // Remembers which treasure is in which box; starts with the treasures in the first boxes.
  const [slotItems, setSlotItems] = useState<SlotItems>(startingSlotItems);
  // True while the player is dragging an item, so scrolling can be paused.
  const [isDragging, setIsDragging] = useState(false);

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

  // Reads the current theme colors.
  const { colors } = useTheme();
  // Builds the styles using those colors.
  const styles = createStyles(colors);
  // Reads the current window width so the layout can react to it.
  const { width } = useWindowDimensions();
  // True on computers and wide tablets, false on phones.
  const isWide = width >= WIDE_SCREEN_MIN_WIDTH;

  // The right side on computers; first on phones.
  const avatarSection = (
    // A bordered panel that holds the avatar.
    <View style={[styles.section, styles.avatarSection]}>
      {/* Section heading. */}
      <Text style={styles.heading}>Avatar</Text>
      {/* Fills the rest of the panel with an outlined box for the 3D character. */}
      <View style={styles.avatarArea}>
        {/* The rotatable 3D character; drag to spin it (touch on phones, mouse on computers). */}
        <CharacterViewer />
      </View>
    </View>
  );

  // Remembers how wide the wardrobe row is (zero until it is first measured).
  const [wardrobeWidth, setWardrobeWidth] = useState(0);
  // Box size: as big as fits across the row, but never bigger than a regular inventory box.
  const equipSize = Math.min(SLOT_SIZE, Math.floor(wardrobeWidth / WARDROBE_ROW_UNITS));
  // The equal space between every side-by-side box, scaled to the box size.
  const itemGap = equipSize * ITEM_GAP_RATIO;
  // Moves the arm boxes up; negative because up is the negative direction on screen.
  const armRaise = { transform: [{ translateY: -equipSize * ARM_RAISE_RATIO }] };

  // Saves the wardrobe row's width whenever its space changes, such as a window resize.
  function handleWardrobeLayout(event: LayoutChangeEvent) {
    // Stores the width so the box size is recalculated.
    setWardrobeWidth(event.nativeEvent.layout.width);
  }

  // The bottom right on computers; second on phones.
  const equipmentSection = (
    // A bordered panel that holds what the character wears and holds.
    <View style={styles.section}>
      {/* Section heading. */}
      <Text style={styles.heading}>Wardrobe</Text>
      {/* The Pack slot for back items (jet packs, backpacks), pinned to the panel's top right corner. */}
      <View style={styles.packCorner}>
        {/* Its name, styled like "Wardrobe" so the two line up across the top. */}
        <Text style={styles.heading}>Pack</Text>
        {/* The empty back-item box, the same size as the other wardrobe boxes. */}
        <EquipSlot size={equipSize} styles={styles} />
      </View>
      {/* A row of five: left hand, left arm, armor column, right arm, right hand, centered in the panel. */}
      {/* It measures its width so the boxes can shrink to fit narrow screens. */}
      {/* The gap puts the same space between every pair of neighboring boxes. */}
      <View style={[styles.equipmentRow, { gap: itemGap }]} onLayout={handleWardrobeLayout}>
        {/* The item held in the left hand. */}
        <EquipSlot size={equipSize} styles={styles} />
        {/* The left arm piece (forearm to upper arm), raised above the hand box. */}
        <EquipSlot size={equipSize} styles={styles} style={armRaise} />
        {/* The four armor boxes stacked top to bottom, with gaps scaled to the box size. */}
        <View style={{ gap: equipSize * ARMOR_GAP_RATIO }}>
          {/* Draws one box for each armor slot: head, chest, legs, feet. */}
          {ARMOR_SLOTS.map((label) => (
            // One armor box; key uses the slot name because each name is unique.
            <EquipSlot key={label} size={equipSize} styles={styles} />
          ))}
        </View>
        {/* The right arm piece, mirroring the left one. */}
        <EquipSlot size={equipSize} styles={styles} style={armRaise} />
        {/* The item held in the right hand. */}
        <EquipSlot size={equipSize} styles={styles} />
      </View>
    </View>
  );

  // The left side on computers; third on phones.
  const inventorySection = (
    // A bordered panel that holds the regular inventory boxes.
    <View style={[styles.section, isWide && styles.fill]}>
      {/* Section heading. */}
      <Text style={styles.heading}>Inventory</Text>
      {/* The grid of empty boxes for collected items. */}
      {/* On computers, scrollable adds a scroll bar on the right when there are more boxes than fit. */}
      <SlotGrid
        minCount={INVENTORY_SLOT_COUNT}
        fillHeight={isWide}
        scrollable={isWide}
        // Pauses this grid's own scrolling while an item is dragged.
        scrollEnabled={!isDragging}
        // Which treasure is in which box.
        slotItems={slotItems}
        // Called when an item is dropped on another box.
        onMoveItem={moveItem}
        // Called when a drag starts (true) or ends (false).
        onDragChange={setIsDragging}
        styles={styles}
      />
    </View>
  );

  // Computer layout: inventory on the left, avatar on the right.
  if (isWide) {
    // Returns the side-by-side layout.
    return (
      // A row that splits the screen into left and right halves.
      <View style={[styles.screen, styles.wideRow]}>
        {/* Left half: the regular inventory, top and bottom. */}
        <View style={styles.column}>{inventorySection}</View>
        {/* Right half: the avatar on top, the equipment below it in the bottom right. */}
        <View style={styles.column}>
          {/* The avatar stretches to fill whatever height the equipment leaves. */}
          {avatarSection}
          {/* The equipment panel takes only the height its boxes need. */}
          {equipmentSection}
        </View>
      </View>
    );
  }

  // Phone layout: every section stacked in a scrollable column.
  return (
    // Lets the player scroll when the sections are taller than the phone.
    // scrollEnabled pauses page scrolling while an item is dragged, so the finger moves the item instead.
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.phoneColumn}
      scrollEnabled={!isDragging}
    >
      {/* First: the avatar. */}
      {avatarSection}
      {/* Second: the equipment. */}
      {equipmentSection}
      {/* Third: the regular inventory. */}
      {inventorySection}
    </ScrollView>
  );
}

// Describes the values EquipSlot needs.
type EquipSlotProps = {
  // Width and height of the box, in pixels.
  size: number;
  // The screen's styles, so the box matches the current theme.
  styles: ReturnType<typeof createStyles>;
  // Extra spacing or positioning for this box; optional, so most boxes skip it.
  style?: StyleProp<ViewStyle>;
};

// Draws one empty equipment box.
function EquipSlot({ size, styles, style }: EquipSlotProps) {
  // Returns the box.
  return (
    // Reuses the inventory box look, sets the size, then applies any extra style.
    <View style={[styles.slot, { width: size, height: size }, style]} />
  );
}

// Describes the values SlotGrid needs.
type SlotGridProps = {
  // On phones, the fewest boxes to draw before rounding up to a full row.
  minCount: number;
  // True on computers: fill the section's height with rows instead of using minCount.
  fillHeight: boolean;
  // True to put the grid in its own scroll area; optional, so it is off unless asked for.
  scrollable?: boolean;
  // False pauses the grid's scroll area (used while dragging an item).
  scrollEnabled: boolean;
  // Which treasure is in which box.
  slotItems: SlotItems;
  // Moves an item from one box number to another.
  onMoveItem: (from: number, to: number) => void;
  // Reports when a drag starts (true) or ends (false).
  onDragChange: (dragging: boolean) => void;
  // The screen's styles, so the boxes match the current theme.
  styles: ReturnType<typeof createStyles>;
};

// Counts how many boxes fit side by side (or top to bottom) in a given length.
function slotsThatFit(length: number) {
  // Each box takes SLOT_SIZE plus one gap; the extra gap accounts for the last box having none.
  return Math.max(1, Math.floor((length + SLOT_GAP) / (SLOT_SIZE + SLOT_GAP)));
}

// Draws a grid of empty item boxes that fills the space it is given.
function SlotGrid({
  minCount,
  fillHeight,
  scrollable = false,
  scrollEnabled,
  slotItems,
  onMoveItem,
  onDragChange,
  styles,
}: SlotGridProps) {
  // Remembers the grid's measured width and height (zero until the first measurement).
  const [size, setSize] = useState({ width: 0, height: 0 });
  // Remembers how tall the visible part of the scroll area is (only used when scrollable).
  const [viewHeight, setViewHeight] = useState(0);

  // Saves the grid's new size whenever its space changes, such as a window resize.
  function handleLayout(event: LayoutChangeEvent) {
    // Pulls the width and height out of the layout event.
    const { width, height } = event.nativeEvent.layout;
    // Stores them so the box count is recalculated.
    setSize({ width, height });
  }

  // Saves the scroll area's visible height, which stays the same no matter how many boxes are inside.
  function handleScrollLayout(event: LayoutChangeEvent) {
    // Stores only the height; the width still comes from the grid itself.
    setViewHeight(event.nativeEvent.layout.height);
  }

  // How many boxes fit across one row.
  const columns = slotsThatFit(size.width);
  // Rows needed to hold at least minCount boxes.
  const minRows = Math.ceil(minCount / columns);
  // Rows that fit in the visible space; a scrolling grid's own height grows with its boxes, so it uses viewHeight.
  const fitRows = slotsThatFit(scrollable ? viewHeight : size.height);
  // Scrolling: fill the view, or more if minCount needs it; computers: fill; phones: hold minCount.
  const rows = scrollable ? Math.max(fitRows, minRows) : fillHeight ? fitRows : minRows;
  // Draws nothing until the grid has been measured, then fills every row completely.
  const count = size.width > 0 ? columns * rows : 0;
  // Distance from one box's left edge to the next box's left edge (box plus gap).
  const step = SLOT_SIZE + SLOT_GAP;
  // Total width of one full row of boxes and gaps.
  const rowWidth = columns * SLOT_SIZE + (columns - 1) * SLOT_GAP;
  // Empty space left of the first box, because rows are centered in the grid.
  const leftOffset = (size.width - rowWidth) / 2;

  // Works out which box an item was dropped on, from its starting box and how far it moved.
  // Returns -1 when it was dropped outside the grid.
  function findDropSlot(fromIndex: number, dx: number, dy: number) {
    // The center of the starting box, measured from the grid's top left corner.
    const startX = leftOffset + (fromIndex % columns) * step + SLOT_SIZE / 2;
    // The vertical center of the starting box.
    const startY = Math.floor(fromIndex / columns) * step + SLOT_SIZE / 2;
    // Which column the moved center landed in.
    const column = Math.floor((startX + dx - leftOffset) / step);
    // Which row the moved center landed in.
    const row = Math.floor((startY + dy) / step);
    // Dropped past the left/right edge or above/below the boxes: no box.
    if (column < 0 || column >= columns || row < 0 || row >= rows) return -1;
    // Turns the row and column back into a box number.
    return row * columns + column;
  }

  // Remembers which box's item is being dragged (-1 means none).
  const [draggingIndex, setDraggingIndex] = useState(-1);

  // Called when a drag starts or ends on box `index`.
  function handleDragChange(index: number, dragging: boolean) {
    // Raises that box while dragging, and lowers it again afterward.
    setDraggingIndex(dragging ? index : -1);
    // Lets the screen pause or resume scrolling.
    onDragChange(dragging);
  }

  // Called when an item is let go: moves it if it landed on a different box.
  // Returns true if it moved, so the item knows whether to slide back.
  function handleDrop(fromIndex: number, dx: number, dy: number) {
    // Finds the box under the dropped item.
    const target = findDropSlot(fromIndex, dx, dy);
    // Outside the grid or back on its own box: nothing to move.
    if (target < 0 || target === fromIndex) return false;
    // Moves (or swaps) the item into the new box.
    onMoveItem(fromIndex, target);
    // Tells the item the move happened.
    return true;
  }

  // The grid of boxes, shared by the scrolling and non-scrolling versions.
  const grid = (
    // A row that wraps onto new lines; it measures itself so the count can be calculated.
    // It only stretches to fill when not scrolling, so a scrolling grid can grow past the view.
    <View style={[styles.slotGrid, fillHeight && !scrollable && styles.fill]} onLayout={handleLayout}>
      {/* Makes a list of `count` numbers and draws one box for each. */}
      {Array.from({ length: count }, (_, index) => (
        // One box; key keeps React's list tracking correct.
        // The box being dragged from is raised so its item draws on top of the other boxes.
        <View key={index} style={[styles.slot, index === draggingIndex && styles.raisedSlot]}>
          {/* If this box holds a treasure, draw it as an item the player can drag. */}
          {slotItems[index] && (
            // key uses the treasure's id so React treats a moved item as a fresh one in its new box.
            <DraggableItem
              key={slotItems[index].id}
              treasure={slotItems[index]}
              slotIndex={index}
              onDrop={handleDrop}
              onDragChange={(dragging) => handleDragChange(index, dragging)}
              styles={styles}
            />
          )}
        </View>
      ))}
    </View>
  );

  // Without scrolling, the grid is returned as is.
  if (!scrollable) return grid;

  // With scrolling, the grid sits inside a scroll area whose bar appears on the right.
  return (
    // Fills the section, measures its visible height, and keeps the bar visible on Android.
    // scrollArea also colors the bar on web to match the theme.
    // scrollEnabled pauses scrolling while an item is dragged.
    <ScrollView
      style={styles.scrollArea}
      onLayout={handleScrollLayout}
      persistentScrollbar
      scrollEnabled={scrollEnabled}
    >
      {/* The boxes; anything below the visible area is reached by scrolling. */}
      {grid}
    </ScrollView>
  );
}

// Describes the values DraggableItem needs.
type DraggableItemProps = {
  // The treasure to draw.
  treasure: Treasure;
  // The number of the box it sits in.
  slotIndex: number;
  // Called when it is let go; returns true if it moved to another box.
  onDrop: (fromIndex: number, dx: number, dy: number) => boolean;
  // Called when a drag starts (true) or ends (false).
  onDragChange: (dragging: boolean) => void;
  // The screen's styles, so the item matches the current theme.
  styles: ReturnType<typeof createStyles>;
};

// Draws one treasure that follows the mouse or finger while held, then drops into a box.
function DraggableItem({ treasure, slotIndex, onDrop, onDragChange, styles }: DraggableItemProps) {
  // How far the item has been pulled from its box; kept between draws without redrawing.
  const offset = useRef(new Animated.ValueXY()).current;
  // Always holds the newest values, because the drag handlers below are made only once.
  const latest = useRef({ slotIndex, onDrop, onDragChange });
  // Updates those values on every draw (for example after the grid is resized).
  latest.current = { slotIndex, onDrop, onDragChange };

  // Sets up the drag handlers once and keeps them for the item's whole life.
  const panResponder = useRef(
    // Builds a handler that tracks a press, its movement, and its release.
    PanResponder.create({
      // Claims the press as soon as the item is touched or clicked.
      onStartShouldSetPanResponder: () => true,
      // Also claims it if movement starts on the item.
      onMoveShouldSetPanResponder: () => true,
      // Refuses to hand the drag over to a scroll area halfway through.
      onPanResponderTerminationRequest: () => false,
      // The press started: tell the screen a drag is happening.
      onPanResponderGrant: () => latest.current.onDragChange(true),
      // While moving: copy the distance moved (dx, dy) into the item's offset so it follows.
      onPanResponderMove: Animated.event([null, { dx: offset.x, dy: offset.y }], {
        // The offset is read by normal layout code, which the native driver can't do on web.
        useNativeDriver: false,
      }),
      // Let go: try to drop it into the box underneath.
      onPanResponderRelease: (_, gesture) => {
        // The drag is over, so scrolling can resume.
        latest.current.onDragChange(false);
        // Asks the grid to move the item; true means it landed in a new box.
        const moved = latest.current.onDrop(latest.current.slotIndex, gesture.dx, gesture.dy);
        // Moved: the item is redrawn in its new box, so this one's offset is cleared at once.
        if (moved) offset.setValue({ x: 0, y: 0 });
        // Not moved: slide it smoothly back to where it started.
        else Animated.spring(offset, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
      },
      // Something else stole the press (for example a phone call): end the drag.
      onPanResponderTerminate: () => {
        // The drag is over, so scrolling can resume.
        latest.current.onDragChange(false);
        // Slides the item back to its box.
        Animated.spring(offset, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
      },
    }),
  ).current;

  // Returns the item.
  return (
    // A moving layer that shifts by the drag offset; the drag handlers are attached to it.
    <Animated.View
      style={[styles.item, { transform: offset.getTranslateTransform() }]}
      {...panResponder.panHandlers}
    >
      {/* The treasure's picture, scaled to fit inside the box without stretching. */}
      {/* accessibilityLabel lets screen readers say the item's name. */}
      <Image source={treasure.image} style={styles.itemImage} accessibilityLabel={treasure.name} />
    </Animated.View>
  );
}

// Creates the screen's styles from the current theme colors.
function createStyles(colors: ReturnType<typeof useTheme>['colors']) {
  // Returns the finished style sheet.
  return StyleSheet.create({
    // The whole screen's background.
    screen: {
      // Fills all available space.
      flex: 1,
      // Uses the theme's background color.
      backgroundColor: colors.background,
    },
    // Computer layout: places the two halves side by side.
    wideRow: {
      // Lays children out left to right.
      flexDirection: 'row',
      // Space between the halves.
      gap: 16,
      // Space between the halves and the screen edge.
      padding: 16,
    },
    // One half of the computer layout.
    column: {
      // Each half takes an equal share of the width.
      flex: 1,
      // Space between the sections inside a half.
      gap: 16,
    },
    // Phone layout: the stacked column inside the scroll view.
    phoneColumn: {
      // Space between the stacked sections.
      gap: 16,
      // Space between the sections and the screen edge.
      padding: 16,
    },
    // The shared look of every section panel.
    section: {
      // Slightly lighter panel color than the background.
      backgroundColor: colors.surface,
      // Thin outline around the panel.
      borderWidth: 1,
      // Outline color from the theme.
      borderColor: colors.border,
      // Rounded panel corners.
      borderRadius: 12,
      // Space inside the panel.
      padding: 16,
      // Space between the heading and the content.
      gap: 12,
    },
    // Makes a section stretch to fill its half of the screen.
    fill: {
      // Takes all remaining height.
      flex: 1,
    },
    // The inventory's scroll area on computers.
    scrollArea: {
      // Takes all remaining height in the section.
      flex: 1,
      // Web only: colors the scroll bar's handle and track with the theme so it blends in.
      // (Phones use their own small overlay bar, so this is skipped there.)
      ...(Platform.OS === 'web' && { scrollbarColor: `${colors.border} ${colors.surface}` }),
    },
    // Sizes the avatar section.
    avatarSection: {
      // Fills the whole right half on computers.
      flex: 1,
      // Keeps it tall enough to see the avatar on phones.
      minHeight: 300,
    },
    // The space where the 3D avatar is drawn.
    avatarArea: {
      // Fills the rest of the avatar panel.
      flex: 1,
      // Thin outline.
      borderWidth: 1,
      // Outline color from the theme.
      borderColor: colors.border,
      // Rounded corners to match the panel.
      borderRadius: 8,
      // Clips the 3D drawing to the rounded corners so it doesn't poke past the outline.
      overflow: 'hidden',
    },
    // The section titles.
    heading: {
      // Medium-large text.
      fontSize: 18,
      // Bold text.
      fontWeight: 'bold',
      // Main text color from the theme.
      color: colors.text,
    },
    // The wrapping row of item boxes.
    slotGrid: {
      // Lays boxes out left to right.
      flexDirection: 'row',
      // Moves boxes to a new line when the row is full.
      flexWrap: 'wrap',
      // Space between boxes.
      gap: SLOT_GAP,
      // Centers the full rows so leftover space is split evenly on both sides.
      justifyContent: 'center',
      // Lines rows up from the top instead of spreading them out.
      alignContent: 'flex-start',
      // Hides any box that would poke past the section's edge.
      overflow: 'hidden',
    },
    // One empty item box.
    slot: {
      // Box width.
      width: SLOT_SIZE,
      // Box height.
      height: SLOT_SIZE,
      // Darker inside than the panel, like an empty slot.
      backgroundColor: colors.background,
      // Thin outline around the box.
      borderWidth: 1,
      // Outline color from the theme.
      borderColor: colors.border,
      // Slightly rounded corners.
      borderRadius: 4,
    },
    // The box whose item is being dragged.
    raisedSlot: {
      // Draws it above the other boxes so the dragged item isn't hidden behind them.
      zIndex: 1,
    },
    // The moving layer that holds a treasure picture.
    item: {
      // Fills the whole box.
      flex: 1,
      // Space between the picture and the box edge.
      padding: 6,
      // Web only: shows a pointing hand on hover and stops the drag from selecting text.
      // "as const" tells TypeScript these are exact allowed values, not any string.
      ...(Platform.OS === 'web' && { cursor: 'pointer' as const, userSelect: 'none' as const }),
    },
    // The treasure picture itself.
    itemImage: {
      // Fills the item layer's width.
      width: '100%',
      // Fills the item layer's height.
      height: '100%',
      // Shrinks the picture to fit without stretching or cropping it.
      resizeMode: 'contain',
    },
    // Holds the Pack name and box in the Wardrobe panel's top right corner.
    packCorner: {
      // Takes it out of the normal top-to-bottom flow so it doesn't push the row down.
      position: 'absolute',
      // Lines its top up with the "Wardrobe" heading (matches the panel's padding).
      top: 16,
      // Keeps it the same distance from the right edge as the heading is from the left.
      right: 16,
      // Centers the name over the box.
      alignItems: 'center',
      // Space between the name and the box.
      gap: 6,
    },
    // The row holding the hands, arms, and armor column.
    equipmentRow: {
      // Lays the three parts out left to right.
      flexDirection: 'row',
      // Centers the three parts across the panel.
      justifyContent: 'center',
      // Lines the hand boxes up with the middle of the armor column.
      alignItems: 'center',
    },
  });
}
