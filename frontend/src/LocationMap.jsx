import React, { useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMapEvents
} from "react-leaflet";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import Location from "./Location";

delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png"
});

function MapClick({ onSelect }) {
  useMapEvents({
    click(event) {
      onSelect(event.latlng);
    }
  });

  return null;
}

function LocationMap({ onLocationSelect }) {
  const [position, setPosition] = useState(null);
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const selectLocation = async (coordinates) => {
    setPosition([coordinates.lat, coordinates.lng]);
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coordinates.lat}&lon=${coordinates.lng}`
      );

      if (!response.ok) {
        throw new Error("Address lookup failed");
      }

      const data = await response.json();
      const selectedAddress =
        data.display_name || "Selected map location";

      setAddress(selectedAddress);

      onLocationSelect({
        address: selectedAddress,
        latitude: coordinates.lat,
        longitude: coordinates.lng
      });
    } catch {
      const selectedAddress = "Selected map location";
      setAddress(selectedAddress);
      setError("Address lookup unavailable. Coordinates are still selected.");

      onLocationSelect({
        address: selectedAddress,
        latitude: coordinates.lat,
        longitude: coordinates.lng
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="location-map-container">
      <p>Click on the map to select a location.</p>

      <MapContainer
        center={[17.385, 78.4867]}
        zoom={5}
        scrollWheelZoom={true}
        style={{ height: "350px", width: "100%" }}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <Location position={position} />
        <MapClick onSelect={selectLocation} />

        {position && (
          <Marker position={position}>
            <Popup>Selected location</Popup>
          </Marker>
        )}
      </MapContainer>

      {loading && <p>Finding address...</p>}

      {address && (
        <div className="selected-location">
          <strong>Selected address:</strong>
          <p>{address}</p>

          {position && (
            <p>
              Latitude: {position[0].toFixed(6)}
              <br />
              Longitude: {position[1].toFixed(6)}
            </p>
          )}
        </div>
      )}

      {error && <p className="location-error">{error}</p>}
    </div>
  );
}

export default LocationMap;