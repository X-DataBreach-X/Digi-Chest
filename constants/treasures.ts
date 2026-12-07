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

// The starting treasures; this is local until the team's database list is ready.
export const STARTING_TREASURES: Treasure[] = [
  // The pearl treasure and its image file.
  { id: 'pearl', name: 'Pearl', image: require('../assets/images/treasures/pearl.png') },
  // The ruby gem treasure and its image file.
  { id: 'ruby-gem', name: 'Ruby Gem', image: require('../assets/images/treasures/ruby-gem.png') },
  // The star fragment treasure and its image file.
  { id: 'star-fragment', name: 'Star Fragment', image: require('../assets/images/treasures/star-fragment.png') },
  // The teal crystal treasure and its image file.
  { id: 'teal-crystal', name: 'Teal Crystal', image: require('../assets/images/treasures/teal-crystal.png') },
];
