import React, { useState, useEffect } from "react";
import { useAuth } from "@clerk/clerk-react";
import {
  FaMagnifyingGlass,
  FaFilter,
  FaPhone,
  FaLocationDot,
  FaClock,
  FaBuilding,
  FaLocationCrosshairs,
  FaRoute,
} from "react-icons/fa6";
import { bloodBankDatabase } from "../../data/hospitalData";
import PatientLayout, { PatientLoader } from "./PatientLayout";

const RED = "#1769AA";
const RED_DK = "#DC3545";

const BG_COLOR = {
  "A+": "#16A34A",
  "A-": "#15803D",
  "B+": "#2563EB",
  "B-": "#1D4ED8",
  "AB+": "#7C3AED",
  "AB-": "#6D28D9",
  "O+": RED,
  "O-": RED_DK,
};

function PatientBloodBanks() {
  useAuth();
  const [loading, setLoading] = useState(true);
  const [bloodBanks, setBloodBanks] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterState, setFilterState] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [showFilter, setShowFilter] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  const [locationInput, setLocationInput] = useState("");
  const [sortByDistance, setSortByDistance] = useState(false);

  const states = ["all", ...new Set(bloodBankDatabase.map((b) => b.state))];

  useEffect(() => {
    setBloodBanks(bloodBankDatabase);
    setLoading(false);
  }, []);

  const getUserLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const location = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setUserLocation(location);
          setLocationInput(`${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`);
          setSortByDistance(true);
        },
        (error) => {
          console.error("Error getting location:", error);
          alert("Unable to get your location. Please enter it manually.");
        }
      );
    } else {
      alert("Geolocation is not supported by your browser.");
    }
  };

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Earth's radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const openGoogleMaps = (bank) => {
    const destination = `${bank.name}, ${bank.address}, ${bank.city}`;
    const url = userLocation
      ? `https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${encodeURIComponent(
          destination
        )}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destination)}`;
    window.open(url, "_blank");
  };

  const filteredBanks = bloodBanks
    .filter((bank) => {
      const matchesSearch =
        bank.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        bank.city.toLowerCase().includes(searchTerm.toLowerCase()) ||
        bank.address.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesState = filterState === "all" || bank.state === filterState;
      const matchesType = filterType === "all" || bank.type === filterType;
      return matchesSearch && matchesState && matchesType;
    })
    .map((bank) => {
      if (userLocation && bank.lat && bank.lng) {
        const distance = calculateDistance(
          userLocation.lat,
          userLocation.lng,
          bank.lat,
          bank.lng
        );
        return { ...bank, distance };
      }
      return { ...bank, distance: null };
    })
    .sort((a, b) => {
      if (sortByDistance && a.distance !== null && b.distance !== null) {
        return a.distance - b.distance;
      }
      return 0;
    });

  const BloodStockBadge = ({ group, count }) => {
    const isLow = count < 10;
    const c = isLow ? RED : BG_COLOR[group] || RED;
    return (
      <div
        style={{
          padding: "6px 6px",
          borderRadius: 8,
          background: `${c}12`,
          border: `1px solid ${c}28`,
          color: c,
          fontSize: "0.73rem",
          fontWeight: 700,
          textAlign: "center",
          fontFamily: "'JetBrains Mono', monospace",
        }}
      >
        {group}: {count}
      </div>
    );
  };

  const TypeBadge = ({ type }) => {
    const colors = {
      government: "#16A34A",
      private: "#7C3AED",
    };
    const c = colors[type] || "#64748B";
    return (
      <span
        style={{
          padding: "4px 10px",
          borderRadius: 999,
          background: `${c}15`,
          border: `1px solid ${c}28`,
          color: c,
          fontSize: "0.72rem",
          fontWeight: 700,
        }}
      >
        {type.charAt(0).toUpperCase() + type.slice(1)}
      </span>
    );
  };

  if (loading) {
    return <PatientLoader message="Loading blood banks..." />;
  }

  return (
    <PatientLayout
      active="blood-banks"
      title="Nearby Blood Banks"
      subtitle="Locate nearby blood banks, inspect real-time unit availability, and get instant directions"
    >
      {/* Search Bar & GPS Location Card */}
      <div className="pt-card pt-card-pad" style={{ marginBottom: 24 }}>
        <div style={{ display: "flex", gap: 12, marginBottom: 14, flexWrap: "wrap" }}>
          <div className="pt-search-wrap" style={{ minWidth: 240 }}>
            <FaMagnifyingGlass className="pt-search-icon" />
            <input
              type="text"
              className="pt-input"
              placeholder="Search blood banks by name, city, or address..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <button
            className="pt-btn-secondary"
            onClick={() => setShowFilter(!showFilter)}
          >
            <FaFilter /> <span>{showFilter ? "Hide Filters" : "Filters"}</span>
          </button>
        </div>

        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <div className="pt-search-wrap" style={{ minWidth: 240 }}>
            <FaLocationCrosshairs className="pt-search-icon" />
            <input
              type="text"
              className="pt-input"
              placeholder="Enter coordinates or detect your current location"
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
            />
          </div>
          <button className="pt-btn-primary" onClick={getUserLocation}>
            <FaLocationCrosshairs /> <span>Use Current Location</span>
          </button>
          {userLocation && (
            <button
              className="pt-btn-secondary"
              style={{ color: RED }}
              onClick={() => {
                setUserLocation(null);
                setLocationInput("");
                setSortByDistance(false);
              }}
            >
              Clear
            </button>
          )}
        </div>

        {userLocation && (
          <div style={{ marginTop: 12, fontSize: "0.82rem", color: "#059669", fontWeight: 600 }}>
            Showing {filteredBanks.length} blood banks sorted by distance from your location
          </div>
        )}

        {/* Collapsible Filter Panel */}
        {showFilter && (
          <div
            style={{
              marginTop: 16,
              paddingTop: 16,
              borderTop: "1px solid #E2E8F0",
              display: "flex",
              gap: 16,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <label style={{ fontSize: "0.84rem", fontWeight: 700, color: "#0F172A" }}>
                State:
              </label>
              <select
                className="pt-select"
                style={{ width: "auto", minWidth: 160 }}
                value={filterState}
                onChange={(e) => setFilterState(e.target.value)}
              >
                {states.map((state) => (
                  <option key={state} value={state}>
                    {state === "all" ? "All States" : state}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <label style={{ fontSize: "0.84rem", fontWeight: 700, color: "#0F172A" }}>
                Type:
              </label>
              <select
                className="pt-select"
                style={{ width: "auto", minWidth: 150 }}
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
              >
                <option value="all">All Types</option>
                <option value="government">Government</option>
                <option value="private">Private</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Blood Banks Grid */}
      {filteredBanks.length === 0 ? (
        <div className="pt-card" style={{ textAlign: "center", padding: "64px 24px", color: "#64748B" }}>
          <FaBuilding style={{ fontSize: 44, marginBottom: 14, color: "#CBD5E1" }} />
          <h3 style={{ fontSize: "1.2rem", fontWeight: 700, color: "#0F172A", margin: "0 0 8px" }}>
            No Blood Banks Found
          </h3>
          <p style={{ margin: 0 }}>Try adjusting your search or filters.</p>
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(330px, 1fr))",
            gap: 20,
          }}
        >
          {filteredBanks.map((bank) => (
            <div
              key={bank.id}
              className="pt-card"
              style={{
                padding: "22px",
                display: "flex",
                flexDirection: "column",
                gap: 14,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 12,
                    background: "rgba(196,18,48,0.1)",
                    display: "grid",
                    placeItems: "center",
                    color: RED,
                    fontSize: "1.15rem",
                  }}
                >
                  <FaBuilding />
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
                  <TypeBadge type={bank.type} />
                  {bank.distance !== null && (
                    <div
                      style={{
                        fontSize: "0.76rem",
                        fontWeight: 700,
                        color: RED,
                        background: "rgba(196,18,48,0.1)",
                        padding: "3px 9px",
                        borderRadius: 999,
                      }}
                    >
                      {bank.distance < 1
                        ? `${(bank.distance * 1000).toFixed(0)}m`
                        : `${bank.distance.toFixed(1)}km`}{" "}
                      away
                    </div>
                  )}
                </div>
              </div>

              <div>
                <h3 style={{ fontSize: "1.06rem", fontWeight: 800, color: "#0F172A", margin: "0 0 8px" }}>
                  {bank.name}
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: "0.83rem", color: "#64748B" }}>
                  <div style={{ display: "flex", alignItems: "flex-start", gap: 7 }}>
                    <FaLocationDot style={{ color: RED, marginTop: 3, flexShrink: 0 }} />
                    <span>{bank.address}, {bank.city}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <FaPhone style={{ color: "#2563EB", flexShrink: 0 }} />
                    <span>{bank.phone}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <FaClock style={{ color: "#059669", flexShrink: 0 }} />
                    <span>{bank.timings}</span>
                  </div>
                </div>
              </div>

              <div
                style={{
                  background: "#F8FAFC",
                  border: "1px solid #E2E8F0",
                  borderRadius: 12,
                  padding: "10px",
                }}
              >
                <div
                  style={{
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    color: "#64748B",
                    marginBottom: 8,
                    fontFamily: "'JetBrains Mono', monospace",
                  }}
                >
                  Available Units
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
                  {Object.entries(bank.bloodStock || {}).map(([group, count]) => (
                    <BloodStockBadge key={group} group={group} count={count} />
                  ))}
                </div>
              </div>

              <button
                className="pt-btn-primary"
                style={{ width: "100%", marginTop: "auto" }}
                onClick={() => openGoogleMaps(bank)}
              >
                <FaRoute /> <span>Get Directions</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </PatientLayout>
  );
}

export default PatientBloodBanks;

