// Type for an image loaded with require(), so TypeScript knows what `image` holds.
import type { ImageSourcePropType } from 'react-native';

// Describes one treasure the player can carry and move around the inventory.
export type Treasure = {
  // A unique name for the item in code, used as React's list key.
  id: string;
  // The name shown to the player.
  name: string;
  // The picture drawn inside the inventory box.
  image: ImageSourcePropType;
};

// The pearl treasure and its image file.
const PEARL: Treasure = { id: 'pearl', name: 'Pearl', image: require('../assets/images/treasures/pearl.png') };
// The ruby gem treasure and its image file.
const RUBY_GEM: Treasure = { id: 'ruby-gem', name: 'Ruby Gem', image: require('../assets/images/treasures/ruby-gem.png') };
// The star fragment treasure and its image file.
const STAR_FRAGMENT: Treasure = { id: 'star-fragment', name: 'Star Fragment', image: require('../assets/images/treasures/star-fragment.png') };
// The teal crystal treasure and its image file.
const TEAL_CRYSTAL: Treasure = { id: 'teal-crystal', name: 'Teal Crystal', image: require('../assets/images/treasures/teal-crystal.png') };

// The treasures the player starts with; this is local until the team's database list is ready.
export const STARTING_TREASURES: Treasure[] = [PEARL, RUBY_GEM];

// Every chest the app knows about: the QR code's text points to the treasures inside that chest.
export const CHESTS: Record<string, Treasure[]> = {
  // Scanning a QR code that says "chest-1" opens this chest, which holds all four treasures.
  'chest-1': [PEARL, RUBY_GEM, STAR_FRAGMENT, TEAL_CRYSTAL],
};
