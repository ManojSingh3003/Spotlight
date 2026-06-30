import { useState, useEffect } from 'react';

interface GeolocationState {
  coords: { lat: number; lng: number } | null;
  error: string | null;
  loading: boolean;
}

let cachedIpPromise: Promise<{lat: number, lng: number}> | null = null;
let globalCoords: { lat: number; lng: number } | null = null;

export const useGeolocation = () => {
  const [state, setState] = useState<GeolocationState>({
    coords: globalCoords,
    error: null,
    loading: !globalCoords,
  });

  useEffect(() => {
    let mounted = true;

    const fetchIpFallback = async () => {
      try {
        if (!cachedIpPromise) {
          console.log('Fetching fallback location via IP...');
          cachedIpPromise = fetch('https://ipapi.co/json/')
            .then(res => res.json())
            .then(data => {
              if (data.latitude && data.longitude) {
                return { lat: data.latitude, lng: data.longitude };
              }
              throw new Error('Invalid IP location data');
            });
        }
        
        const coords = await cachedIpPromise;
        globalCoords = coords;
        if (mounted) {
          setState({
            coords,
            error: null,
            loading: false
          });
        }
      } catch (err) {
        console.error('IP Fallback failed, using default San Francisco location.', err);
        globalCoords = { lat: 37.7749, lng: -122.4194 };
        if (mounted) {
          setState({ 
            coords: globalCoords,
            error: null, 
            loading: false 
          });
        }
      }
    };

    if (!navigator.geolocation) {
      console.warn('Geolocation is not supported, falling back to IP location.');
      fetchIpFallback();
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        globalCoords = { lat: position.coords.latitude, lng: position.coords.longitude };
        setState({
          coords: globalCoords,
          error: null,
          loading: false,
        });
      },
      (error) => {
        console.warn('Geolocation error, falling back to IP location.', error);
        fetchIpFallback();
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  return state;
};
