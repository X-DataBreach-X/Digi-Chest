// useRef blocks double scans without redrawing; useState remembers what to show.
import { useRef, useState } from 'react';
// Built-in React Native pieces used to build the screen.
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
// The live camera view (with QR reading) and the hook that asks for camera permission.
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
// Tells whether this tab is the one on screen, so the camera only runs while it is.
import { useIsFocused } from 'expo-router';

// The shared inventory and the shape of a chest-opening result.
import { useInventory, type ChestResult } from '../../constants/inventory';
// Gives the screen the current light or dark colors.
import { useTheme } from '../../constants/theme';

// The widest the Chest panel gets, so it stays a tidy centered card on computers.
const PANEL_MAX_WIDTH = 520;

// The Chest tab: scan a chest's QR code with the camera to open it.
export default function ChestScreen() {
  // Reads the current theme colors.
  const { colors } = useTheme();
  // Builds the styles using those colors.
  const styles = createStyles(colors);
  // The open-chest action from the shared inventory.
  const { openChest } = useInventory();
  // Camera permission (null while still checking) and a function that asks the user for it.
  const [permission, requestPermission] = useCameraPermissions();
  // True while this tab is on screen.
  const isFocused = useIsFocused();
  // What the last scan found; null means the camera is waiting for a scan.
  const [result, setResult] = useState<ChestResult | null>(null);
  // An error message if the camera could not start (for example, no camera on the device).
  const [cameraError, setCameraError] = useState<string | null>(null);
  // True once a code has been read, so the camera's rapid repeat readings are ignored.
  const scanned = useRef(false);

  // Called by the camera each time it sees a QR code.
  function handleScan({ data }: BarcodeScanningResult) {
    // Already handled a code: ignore the repeats that arrive before the screen updates.
    if (scanned.current) return;
    // Blocks further scans until the player asks to scan again.
    scanned.current = true;
    // Opens the chest (if the code is one) and shows what happened.
    setResult(openChest(data));
  }

  // Clears the last result so the camera starts looking for a new code.
  function scanAgain() {
    // Allows the next code to be read.
    scanned.current = false;
    // Brings the camera back.
    setResult(null);
  }

  // Picks what goes inside the panel, depending on permission and the last scan.
  let content;
  // Still checking whether the camera is allowed.
  if (!permission) {
    // A short waiting message.
    content = <Text style={styles.message}>Checking camera access…</Text>;
  }
  // Not allowed yet: explain why it's needed and offer to ask (or say how to fix it).
  else if (!permission.granted) {
    // The message and, if the device still allows asking, a button.
    content = (
      <>
        {/* Why the camera is needed. */}
        <Text style={styles.message}>Digi-Chest needs your camera to scan chests.</Text>
        {/* canAskAgain is false once the user has blocked it; then only device settings can fix it. */}
        {permission.canAskAgain ? (
          // Shows the device's (or browser's) permission prompt when pressed.
          <Pressable style={styles.button} onPress={requestPermission}>
            {/* The button's label. */}
            <Text style={styles.buttonText}>Allow camera</Text>
          </Pressable>
        ) : (
          // Tells the user where to turn the camera back on.
          <Text style={styles.hint}>Camera access is blocked. Turn it on in your device or browser settings.</Text>
        )}
      </>
    );
  }
  // A code was scanned: show what happened instead of the camera.
  else if (result) {
    // The result card and a button to scan again.
    content = (
      <>
        {/* The headline for this result. */}
        <Text style={styles.title}>
          {/* Not a chest, a chest with new treasures, or a chest with nothing new. */}
          {!result.found ? 'Not a chest' : result.newItems.length > 0 ? 'Chest opened!' : 'Chest is empty'}
        </Text>
        {/* Explains the headline in one line. */}
        <Text style={styles.message}>
          {!result.found
            ? "That QR code isn't a Digi-Chest. Try another one."
            : result.newItems.length > 0
              ? 'These treasures were added to your Inventory:'
              : 'You already have every treasure in this chest.'}
        </Text>
        {/* Lists each new treasure with its picture (nothing is drawn when there are none). */}
        {result.found && result.newItems.length > 0 && (
          // A wrapping row so the treasures fit any screen width.
          <View style={styles.treasureRow}>
            {/* One card per new treasure. */}
            {result.newItems.map((treasure) => (
              // key uses the treasure's id because each id is unique.
              <View key={treasure.id} style={styles.treasureCard}>
                {/* The treasure's picture, scaled to fit without stretching. */}
                <Image source={treasure.image} style={styles.treasureImage} accessibilityLabel={treasure.name} />
                {/* The treasure's name under its picture. */}
                <Text style={styles.treasureName}>{treasure.name}</Text>
              </View>
            ))}
          </View>
        )}
        {/* Goes back to the camera for another scan. */}
        <Pressable style={styles.button} onPress={scanAgain}>
          {/* The button's label. */}
          <Text style={styles.buttonText}>Scan another chest</Text>
        </Pressable>
      </>
    );
  }
  // The camera could not start.
  else if (cameraError) {
    // Shows the reason so the user knows scanning won't work here.
    content = <Text style={styles.message}>The camera couldn't start: {cameraError}</Text>;
  }
  // Allowed and waiting: show the live camera.
  else {
    // The instructions and the camera box.
    content = (
      <>
        {/* Tells the user what to do. */}
        <Text style={styles.message}>Point your camera at a chest's QR code to open it.</Text>
        {/* A square box with rounded corners that holds the camera picture. */}
        <View style={styles.cameraBox}>
          {/* Only runs while this tab is on screen, so the camera turns off on other tabs. */}
          {isFocused && (
            // The live camera, reading QR codes only; the back camera on phones.
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={handleScan}
              onMountError={(error) => setCameraError(error.message)}
            />
          )}
        </View>
      </>
    );
  }

  // Returns the screen.
  return (
    // Scrolls if the panel is taller than the window (short phones or small computer windows).
    <ScrollView style={styles.screen} contentContainerStyle={styles.screenContent}>
      {/* The bordered panel, full width on phones and a centered card on computers. */}
      <View style={styles.panel}>
        {/* Panel heading, styled like the Inventory tab's headings. */}
        <Text style={styles.heading}>Scan a Chest</Text>
        {/* Whatever was picked above. */}
        {content}
      </View>
    </ScrollView>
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
    // The scrolling content: centers the panel and adds space around it.
    screenContent: {
      // Space between the panel and the screen edge (matches the Inventory tab).
      padding: 16,
      // Centers the panel left to right on wide screens.
      alignItems: 'center',
    },
    // The bordered panel, matching the Inventory tab's sections.
    panel: {
      // Full width on phones...
      width: '100%',
      // ...but no wider than this on computers.
      maxWidth: PANEL_MAX_WIDTH,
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
      // Space between the items inside.
      gap: 12,
    },
    // The panel heading.
    heading: {
      // Medium-large text.
      fontSize: 18,
      // Bold text.
      fontWeight: 'bold',
      // Main text color from the theme.
      color: colors.text,
    },
    // The big result headline ("Chest opened!").
    title: {
      // Larger than the heading so the result stands out.
      fontSize: 22,
      // Bold text.
      fontWeight: 'bold',
      // The theme's gold accent, like treasure.
      color: colors.accent,
      // Centered in the panel.
      textAlign: 'center',
    },
    // Normal explanation text.
    message: {
      // Regular reading size.
      fontSize: 16,
      // Main text color from the theme.
      color: colors.text,
      // Centered in the panel.
      textAlign: 'center',
    },
    // Smaller, quieter help text.
    hint: {
      // Slightly smaller text.
      fontSize: 14,
      // Muted text color from the theme.
      color: colors.textMuted,
      // Centered in the panel.
      textAlign: 'center',
    },
    // The box that holds the camera picture.
    cameraBox: {
      // Fills the panel's width.
      width: '100%',
      // Keeps it square at any width.
      aspectRatio: 1,
      // Dark backdrop while the camera starts up.
      backgroundColor: colors.background,
      // Thin outline.
      borderWidth: 1,
      // Outline color from the theme.
      borderColor: colors.border,
      // Rounded corners to match the panel.
      borderRadius: 8,
      // Clips the camera picture to the rounded corners.
      overflow: 'hidden',
    },
    // The wrapping row of new treasures.
    treasureRow: {
      // Lays treasures out left to right.
      flexDirection: 'row',
      // Moves treasures to a new line when the row is full.
      flexWrap: 'wrap',
      // Centers the treasures in the panel.
      justifyContent: 'center',
      // Space between treasure cards.
      gap: 12,
    },
    // One new treasure's card.
    treasureCard: {
      // Same size as an inventory box, plus room for the name.
      width: 96,
      // Centers the picture and name.
      alignItems: 'center',
      // Space between the picture and the name.
      gap: 6,
    },
    // The new treasure's picture.
    treasureImage: {
      // Inventory box width.
      width: 96,
      // Inventory box height.
      height: 96,
      // Shrinks the picture to fit without stretching or cropping it.
      resizeMode: 'contain',
    },
    // The new treasure's name.
    treasureName: {
      // Slightly smaller text.
      fontSize: 14,
      // Main text color from the theme.
      color: colors.text,
      // Centered under the picture.
      textAlign: 'center',
    },
    // The gold action button.
    button: {
      // The theme's gold accent.
      backgroundColor: colors.accent,
      // Rounded button corners.
      borderRadius: 8,
      // Space above and below the label.
      paddingVertical: 12,
      // Space left and right of the label.
      paddingHorizontal: 20,
      // Centers the button in the panel instead of stretching it.
      alignSelf: 'center',
    },
    // The button's label.
    buttonText: {
      // Bold text.
      fontWeight: 'bold',
      // Regular reading size.
      fontSize: 16,
      // Background color, so it contrasts with the gold in both light and dark themes.
      color: colors.background,
    },
  });
}
