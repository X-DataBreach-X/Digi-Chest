import { useEffect, useRef, useState } from "react";
import * as Location from "expo-location";
import MapView, {
  PROVIDER_GOOGLE,
  type Region,
  type UserLocationChangeEvent,
} from "react-native-maps";
import {
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";

// Keep the map visually quiet so the user's position remains the primary focus.
// This is especially useful for the compact, non-interactive navigation view.
const googleMapStyle = [
  {
    featureType: "all",
    elementType: "labels",
    stylers: [
      {
        visibility: "off",
      },
    ],
  },
];

// Fallback viewport shown before the device has supplied a real location.
// The region is replaced by the user's location once permission and tracking succeed.
const defaultRegion: Region = {
  latitude: 39.7392,
  longitude: -104.9903,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

// The latitude/longitude pair shared by native map events and Expo location updates.
type Coordinate = {
  latitude: number;
  longitude: number;
};

// Approximate the distance between two nearby coordinates. At the short distances
// used here, converting degrees to meters is sufficient and avoids extra map work.
function distanceInMeters(
  first: Coordinate,
  second: Coordinate,
) {
  const latitudeMeters = (first.latitude - second.latitude) * 111_000;

  const longitudeMeters = (first.longitude - second.longitude) * 111_000 * Math.cos((first.latitude * Math.PI) / 180);

  return Math.hypot(latitudeMeters, longitudeMeters);
}

// Displays a location-focused map that follows the user while still allowing
// zooming. Camera movement is kept in refs so frequent GPS updates do not cause
// unnecessary renders.
export default function MapScreen() {
  // The map ref is needed for imperative camera updates because the map itself
  // remains mounted while location state changes.
  const mapRef = useRef<MapView | null>(null);

  // Stores the last smoothed heading so compass noise does not rotate the map
  // abruptly whenever the device reports a slightly different bearing.
  const headingRef = useRef<number | null>(null);

  // `userRegion` drives the initial camera position and keeps the latest Expo
  // location available to the recentering logic.
  const [userRegion, setUserRegion] = useState<Region | null>(null);

  // Controls whether the native map is allowed to draw the user's location dot.
  const [permissionGranted, setPermissionGranted] = useState(false);

  // Holds a user-facing error when permission or location tracking cannot start.
  const [locationError, setLocationError] = useState<string | null>(null);

  // Native map callbacks and Expo updates arrive independently. These refs keep
  // the freshest coordinate and the last camera target without triggering renders.
  const nativeUserCoordinate = useRef<Coordinate | null>(null);
  const lastCenteredCoordinate = useRef<Coordinate | null>(null);

  // Native map location events provide a coordinate for the map's own user marker.
  // Cache it and recenter only after meaningful movement to avoid camera jitter.
  function handleNativeUserLocationChange(event: UserLocationChangeEvent,) {
    const coordinate = event.nativeEvent.coordinate;

    if (!coordinate) {
      return;
    }

    nativeUserCoordinate.current = coordinate;

    if (!mapRef.current) {
      return;
    }

    const lastCoordinate = lastCenteredCoordinate.current;

    if (
      lastCoordinate && distanceInMeters(lastCoordinate, coordinate) < 3
    ) {
      return;
    }

    lastCenteredCoordinate.current = coordinate;
    centerOnUser();
  }

  // Request permission, establish the first viewport, and subscribe to ongoing
  // GPS updates. The cancellation flag prevents late async results from updating
  // state after the screen has unmounted.
  useEffect(() => {
    let isCancelled = false;
    let locationSubscription: Location.LocationSubscription | null = null;

    async function startLocationTracking() {
      try {
        const permission =
          await Location.requestForegroundPermissionsAsync();

        if (permission.status !== "granted") {
          if (!isCancelled) {
            setLocationError("Location permission was denied.");
          }
          return;
        }

        if (!isCancelled) {
          setPermissionGranted(true);
        }

        const initialLocation =
          await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.BestForNavigation,
          });

        const initialRegion: Region = {
          latitude: initialLocation.coords.latitude,
          longitude: initialLocation.coords.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        };

        if (!isCancelled) {
          setUserRegion(initialRegion);
        }

        // Use Expo's stream for accurate position and heading data. Heading is
        // applied separately so the camera can turn smoothly while moving.
        locationSubscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.BestForNavigation,
            timeInterval: 1000,
            distanceInterval: 5,
          },
          (newLocation) => {
            const speed = newLocation.coords.speed ?? 0;
            const travelHeading = newLocation.coords.heading ?? -1;

            // Ignore unreliable stationary headings and only rotate while moving.
            // Each accepted change is blended toward the new heading, which makes
            // the map feel stable despite noisy compass readings.
            if (
              speed >= 1 && travelHeading >= 0 && mapRef.current
            ) {
              const previousHeading = headingRef.current;

              if (previousHeading === null) {
                headingRef.current = travelHeading;

                mapRef.current.animateCamera(
                  { heading: travelHeading },
                  { duration: 150 },
                );
              } else {
                const change = ((travelHeading - previousHeading + 540) % 360) - 180;

                if (Math.abs(change) >= 3) {
                  const nextHeading = (previousHeading + change * 0.25 + 360) % 360;

                  headingRef.current = nextHeading;

                  mapRef.current.animateCamera(
                    { heading: nextHeading },
                    { duration: 150 },
                  );
                }
              }
            }

            // Keep the latest GPS position in state for the fallback recenter path.
            const newRegion: Region = {
              latitude: newLocation.coords.latitude,
              longitude: newLocation.coords.longitude,
              latitudeDelta: 0.01,
              longitudeDelta: 0.01,
            };

            if (!isCancelled) {
              setUserRegion(newRegion);
            }
          },
        );

        if (isCancelled) {
          locationSubscription?.remove();
        }
      } catch {
        if (!isCancelled) {
          setLocationError("Unable to track your location.");
        }
      }
    }

    startLocationTracking();

    return () => {
      isCancelled = true;
      locationSubscription?.remove();
    };
  }, []);

  // On the first successful location update, center the map unless the native
  // map has already supplied its own user coordinate.
  useEffect(() => {
    if (!userRegion || !mapRef.current || nativeUserCoordinate.current) {
      return;
    }

    centerOnUser();
  }, [userRegion]);

  // Imperatively move the camera to the best-known user coordinate. Native map
  // data takes precedence because it is tied directly to the rendered user dot.
  function centerOnUser() {
    const coordinate = nativeUserCoordinate.current ?? userRegion;

    if (!coordinate || !mapRef.current) {
      return;
    }

    mapRef.current.animateCamera(
      {
        center: {
          latitude: coordinate.latitude,
          longitude: coordinate.longitude,
        },
      },
      {duration: 0},
    );
  }

  // Prevent the map from staying displaced after a camera gesture or an internal
  // map update. A 3-meter tolerance avoids fighting tiny GPS/map rounding changes.
  function handleRegionChangeComplete(region: Region) {
    const coordinate = nativeUserCoordinate.current ?? userRegion;

    if (!coordinate) {
      return;
    }

    const hasDrifted = distanceInMeters(region, coordinate) > 3;

    if (hasDrifted) {
      centerOnUser();
    }
  }

  return (
    <View style={styles.container}>
      {/* Disable panning/rotation so this view stays centered on the user while
          retaining a bounded zoom range for exploring the surrounding area. */}
      <MapView
        ref={mapRef}
        provider={
          Platform.OS === "android"
            ? PROVIDER_GOOGLE
            : undefined
        }
        style={styles.map}
        customMapStyle={googleMapStyle}
        showsBuildings
        showsUserLocation={permissionGranted}
        onUserLocationChange={handleNativeUserLocationChange}
        zoomControlEnabled={false}
        scrollEnabled={false}
        zoomEnabled
        rotateEnabled={false}
        pitchEnabled={false}
        scrollDuringRotateOrZoomEnabled={false}
        minDelta={0.004}
        maxDelta={0.025}
        onRegionChangeComplete={handleRegionChangeComplete}
        initialRegion={defaultRegion}
      />

      {locationError && (
        <Text style={styles.error}>
          {locationError}
        </Text>
      )}
    </View>
  );
}

// Layout styles keep the map full-screen and place tracking errors above it.
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  map: {
    flex: 1,
  },

  error: {
    position: "absolute",
    top: 20,
    right: 20,
    left: 20,
    padding: 12,
    color: "red",
    backgroundColor: "white",
  },
});
