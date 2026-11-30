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

export default function MapScreen() {
  const mapRef = useRef<MapView | null>(null);
  const headingRef = useRef<number | null>(null);

  const [userRegion, setUserRegion] = useState<Region | null>(null);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const nativeUserCoordinate = useRef<{
    latitude: number;
    longitude: number;
  } | null>(null);

  function handleNativeUserLocationChange(event: UserLocationChangeEvent) {
    const coordinate = event.nativeEvent.coordinate;

    if (!coordinate) {
      return;
    }

    nativeUserCoordinate.current = coordinate;

    if (!mapRef.current) {
      return;
    }

    mapRef.current.animateCamera(
      {
        center: {
          latitude: coordinate.latitude,
          longitude: coordinate.longitude,
        },
      },
      {duration: 1},
    );
  }

  useEffect(() => {
    let isCancelled = false;
    let locationSubscription: Location.LocationSubscription | null = null;
    let headingSubscription: Location.LocationSubscription | null = null;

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

        headingSubscription = await Location.watchHeadingAsync(
          (headingData) => {
            const heading =
              headingData.trueHeading >= 0
                ? headingData.trueHeading
                : headingData.magHeading;

            if (heading < 0 || !mapRef.current) {
              return;
            }

            const previousHeading = headingRef.current;

            if (previousHeading === null) {
              headingRef.current = heading;
              mapRef.current.animateCamera(
                { heading },
                { duration: 100 },
              );
              return;
            }

            const change =
              ((heading - previousHeading + 540) % 360) - 180;

            if (Math.abs(change) < 0.5) {
              return;
            }

            // Smooth noisy compass readings and follow the shortest turn
            // across the 0/360 degree boundary.
            const smoothedHeading =
              (previousHeading + change * 0.2 + 360) % 360;

            headingRef.current = smoothedHeading;

            mapRef.current.animateCamera(
              { heading: smoothedHeading },
              { duration: 100 },
            );
          },
        );

        const initialLocation =
          await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.High,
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

        locationSubscription =
          await Location.watchPositionAsync(
            {
              accuracy: Location.Accuracy.High,
              timeInterval: 1000,
              distanceInterval: 3,
            },
            (newLocation) => {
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
      headingSubscription?.remove();
    };
  }, []);

  useEffect(() => {
    if (!userRegion || !mapRef.current) {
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
      {duration: 1},
    );
  }

  function handleRegionChangeComplete(region: Region) {
    const coordinate = nativeUserCoordinate.current ?? userRegion;

    if (!coordinate) {
      return;
    }

    const hasDrifted = Math.abs(region.latitude - coordinate.latitude) > 0.000001 || Math.abs(region.longitude - coordinate.longitude) > 0.000001;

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
