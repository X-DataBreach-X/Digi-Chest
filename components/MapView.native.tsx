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

const defaultRegion: Region = {
  latitude: 39.7392,
  longitude: -104.9903,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

type Coordinate = {
  latitude: number;
  longitude: number;
};

function distanceInMeters(
  first: Coordinate,
  second: Coordinate,
) {
  const latitudeMeters = (first.latitude - second.latitude) * 111_000;

  const longitudeMeters = (first.longitude - second.longitude) * 111_000 * Math.cos((first.latitude * Math.PI) / 180);

  return Math.hypot(latitudeMeters, longitudeMeters);
}

export default function MapScreen() {
  const mapRef = useRef<MapView | null>(null);
  const headingRef = useRef<number | null>(null);

  const [userRegion, setUserRegion] = useState<Region | null>(null);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const nativeUserCoordinate = useRef<Coordinate | null>(null);
  const lastCenteredCoordinate = useRef<Coordinate | null>(null);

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

        locationSubscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.BestForNavigation,
            timeInterval: 1000,
            distanceInterval: 5,
          },
          (newLocation) => {
            const speed = newLocation.coords.speed ?? 0;
            const travelHeading = newLocation.coords.heading ?? -1;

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

  useEffect(() => {
    if (!userRegion || !mapRef.current || nativeUserCoordinate.current) {
      return;
    }

    centerOnUser();
  }, [userRegion]);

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
