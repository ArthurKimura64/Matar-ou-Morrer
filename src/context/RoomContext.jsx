import { createContext, useContext, useMemo } from 'react';

const RoomStaticContext = createContext(null);
const RoomLiveContext = createContext(null);

export const RoomProvider = ({ staticValue, liveValue, children }) => (
  <RoomStaticContext.Provider value={staticValue}>
    <RoomLiveContext.Provider value={liveValue}>{children}</RoomLiveContext.Provider>
  </RoomStaticContext.Provider>
);

export const useRoomStatic = () => useContext(RoomStaticContext);
export const useRoomLive = () => useContext(RoomLiveContext);

export const useRoomContext = () => {
  const staticCtx = useContext(RoomStaticContext);
  const liveCtx = useContext(RoomLiveContext);
  return useMemo(() => {
    if (!staticCtx && !liveCtx) return null;
    return { ...staticCtx, ...liveCtx };
  }, [staticCtx, liveCtx]);
};