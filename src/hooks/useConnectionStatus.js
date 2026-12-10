import { useEffect, useRef, useState } from 'react';
import { RoomService } from '../services/roomService';
import { subscribeAppResume } from "../utils/appResume"

const CHECK_COOLDOWN_MS = 15000;

export const useConnectionStatus = () => {
  const [connectionStatus, setConnectionStatus] = useState({
    isConnected: true,
    latency: null,
    lastCheck: Date.now(),
    isChecking: false
  });
  const lastCheckAtRef = useRef(0);

  useEffect(() => {
    let checkInterval;
    let isMounted = true;

    const checkConnection = async (force = false) => {
      if (!isMounted) return;
      const now = Date.now();
      if (!force && now - lastCheckAtRef.current < CHECK_COOLDOWN_MS) return;
      lastCheckAtRef.current = now;

      setConnectionStatus((prev) => ({ ...prev, isChecking: true }));

      try {
        const result = await RoomService.testConnection();
        if (isMounted) {
          setConnectionStatus({
            isConnected: result.connected,
            latency: result.latency,
            lastCheck: Date.now(),
            isChecking: false,
            error: result.error
          });
        }
      } catch (error) {
        if (isMounted) {
          setConnectionStatus((prev) => ({
            ...prev,
            isConnected: false,
            isChecking: false,
            error: error.message
          }));
        }
      }
    };

    checkConnection(true);
    checkInterval = setInterval(() => checkConnection(false), 120000);

    const handleVisibilityChange = () => {
      if (!document.hidden) checkConnection(false);
    };
    const handleOnline = () => checkConnection(true);

    const unsubscribeResume = subscribeAppResume((reason) => {
  checkConnection(reason === "online")
})

    return () => {
      isMounted = false;
      clearInterval(checkInterval);
      unsubscribeResume();
    };
  }, []);

  const forceCheck = async () => {
    lastCheckAtRef.current = Date.now();
    setConnectionStatus((prev) => ({ ...prev, isChecking: true }));

    try {
      const result = await RoomService.testConnection();
      setConnectionStatus({
        isConnected: result.connected,
        latency: result.latency,
        lastCheck: Date.now(),
        isChecking: false,
        error: result.error
      });
      return result;
    } catch (error) {
      setConnectionStatus((prev) => ({
        ...prev,
        isConnected: false,
        isChecking: false,
        error: error.message
      }));
      throw error;
    }
  };

  return { connectionStatus, forceCheck };
};
