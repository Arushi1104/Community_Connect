import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { useEffect } from "react";
import "leaflet/dist/leaflet.css";

// Fix Leaflet default icon issue
import icon from "leaflet/dist/images/marker-icon.png";
import iconShadow from "leaflet/dist/images/marker-shadow.png";

let DefaultIcon = L.icon({
  iconUrl: icon,
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

interface MapProps {
  markers?: Array<{
    id: number;
    lat: number;
    lng: number;
    title: string;
    type: "complaint" | "event";
  }>;
  onLocationSelect?: (lat: number, lng: number) => void;
  selectedLocation?: { lat: number; lng: number } | null;
  center?: [number, number];
  zoom?: number;
  className?: string;
}

function LocationMarker({ onSelect, position }: { onSelect?: (lat: number, lng: number) => void, position?: { lat: number; lng: number } | null }) {
  const map = useMapEvents({
    click(e) {
      if (onSelect) {
        onSelect(e.latlng.lat, e.latlng.lng);
        map.flyTo(e.latlng, map.getZoom());
      }
    },
  });

  return position ? <Marker position={position} /> : null;
}

export default function Map({ markers = [], onLocationSelect, selectedLocation, center = [51.505, -0.09], zoom = 13, className }: MapProps) {
  
  // Custom icons based on type
  const getIcon = (type: "complaint" | "event") => {
    return new L.Icon({
      iconUrl: type === "complaint" 
        ? "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/markers-default/red-marker.svg" 
        : "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/markers-default/green-marker.svg",
      shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png",
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
      shadowSize: [41, 41]
    });
  };

  return (
    <div className={`rounded-xl overflow-hidden border border-border shadow-sm ${className}`}>
      <MapContainer center={center} zoom={zoom} scrollWheelZoom={true} className="w-full h-full z-0">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        
        {/* Render existing markers */}
        {markers.map((marker) => (
          <Marker 
            key={marker.id} 
            position={[marker.lat, marker.lng]}
            icon={getIcon(marker.type)}
          >
            <Popup className="font-sans">
              <strong>{marker.title}</strong>
              <br />
              <span className="capitalize text-sm text-muted-foreground">{marker.type}</span>
            </Popup>
          </Marker>
        ))}

        {/* Handle location selection */}
        <LocationMarker onSelect={onLocationSelect} position={selectedLocation} />
      </MapContainer>
    </div>
  );
}
