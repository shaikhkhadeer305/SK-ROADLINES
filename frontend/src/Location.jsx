import { useEffect } from "react";
import { useMap } from "react-leaflet";

function Location({ position }) {
  const map = useMap();

  useEffect(() => {
    if (position) {
      map.flyTo(position, 13);
    }
  }, [position, map]);

  return null;
}

export default Location;