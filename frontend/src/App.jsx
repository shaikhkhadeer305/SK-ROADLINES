import { useState, useEffect } from "react";
import "./App.css";

import Analytics from "./Analytics";
import Login from "./Login";
import Signup from "./Signup";
import Home from "./Home";
import Drivers from "./Drivers";

const API = "http://127.0.0.1:8000";

function App() {
  const [user, setUser] = useState(() => {
    const token = sessionStorage.getItem("token");
    return token
      ? {
          token,
          username: sessionStorage.getItem("username"),
          company_name: sessionStorage.getItem("company_name")
        }
      : null;
  });

  const [page, setPage] = useState(() =>
    sessionStorage.getItem("token") ? "dashboard" : "home"
  );

  const [businessTrips, setBusinessTrips] = useState([]);
  const [vehicleExpenses, setVehicleExpenses] = useState([]);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [trucks, setTrucks] = useState([]);

  const [loading, setLoading] = useState(false);
  const [enquiryLoading, setEnquiryLoading] = useState(false);
  const [truckLoading, setTruckLoading] = useState(false);
  const [updatingEnquiry, setUpdatingEnquiry] = useState(null);
  const [deletingEnquiry, setDeletingEnquiry] = useState(null);
  const [updatingTruckLocation, setUpdatingTruckLocation] = useState(null);
  const [deletingTruck, setDeletingTruck] = useState(null);
  const [editingTruck, setEditingTruck] = useState(null);
  const [savingTruck, setSavingTruck] = useState(null);
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [matchingResults, setMatchingResults] = useState(null);
  const [matchingLoading, setMatchingLoading] = useState(false);
  const [error, setError] = useState("");

  const [searchText, setSearchText] = useState("");
  const [filterType, setFilterType] = useState("All");
  const [enquirySearch, setEnquirySearch] = useState("");
  const [pickupFilter, setPickupFilter] = useState("All");
  const [deliveryFilter, setDeliveryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  const [truckCapacity, setTruckCapacity] = useState(20);
  const [cargoWeight, setCargoWeight] = useState(15);
  const [distance, setDistance] = useState(500);
  const [routeMatch, setRouteMatch] = useState(1);
  const [freight, setFreight] = useState(40000);
  const [fuelCost, setFuelCost] = useState(25000);
  const [otherCost, setOtherCost] = useState(3000);
  const [suitability, setSuitability] = useState(null);
  const [profit, setProfit] = useState(null);

  const [truckNumber, setTruckNumber] = useState("");
  const [truckType, setTruckType] = useState("Container");
  const [truckCapacityInput, setTruckCapacityInput] = useState(25);
  const [currentLocation, setCurrentLocation] = useState("");
  const [availableDestination, setAvailableDestination] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [locationLoading, setLocationLoading] = useState(false);
  const [registeringTruck, setRegisteringTruck] = useState(false);

  const companyName = user?.company_name?.trim() || "Transport Company";

  // Logout and clear company-specific data from the screen.
  const handleLogout = async () => {
    const token = sessionStorage.getItem("token");
    if (token) {
      try {
        await fetch(`${API}/auth/logout`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` }
        });
      } catch {
        console.log("Logout request failed");
      }
    }

    ["token", "username", "company_name"].forEach(key =>
      sessionStorage.removeItem(key)
    );

    setUser(null);
    setHistory([]);
    setEnquiries([]);
    setTrucks([]);
    setBusinessTrips([]);
    setVehicleExpenses([]);
    setSelectedEnquiry(null);
    setMatchingResults(null);
    setEditingTruck(null);
    setSuitability(null);
    setProfit(null);
    setError("");
    setPage("home");
  };

  // Common authenticated API helper.
  const apiFetch = async (url, options = {}) => {
    const token = sessionStorage.getItem("token");
    if (!token) throw new Error("Login token missing. Please login again.");

    const response = await fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${token}`
      }
    });

    if (response.status === 401) {
      await handleLogout();
      throw new Error("Session expired. Please login again.");
    }
    return response;
  };

  const readResponse = async response => {
    const text = await response.text();
    if (!text) return {};
    try {
      return JSON.parse(text);
    } catch {
      return { detail: text };
    }
  };

  // Data loaders.
  const loadHistory = async () => {
    try {
      setLoading(true);
      const response = await apiFetch(`${API}/history`);
      const data = await readResponse(response);
      if (!response.ok) throw new Error(data.detail || "History loading failed");
      setHistory(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadEnquiries = async () => {
    try {
      setEnquiryLoading(true);
      const response = await apiFetch(`${API}/enquiries`);
      const data = await readResponse(response);
      if (!response.ok) throw new Error(data.detail || "Enquiries loading failed");
      setEnquiries(Array.isArray(data) ? data : []);
    } catch (err) {
      setError("Enquiry Error: " + err.message);
    } finally {
      setEnquiryLoading(false);
    }
  };

  const loadTrucks = async () => {
    try {
      setTruckLoading(true);
      const response = await apiFetch(`${API}/trucks`);
      const data = await readResponse(response);
      if (!response.ok) throw new Error(data.detail || "Truck loading failed");
      setTrucks(Array.isArray(data) ? data : data.trucks || []);
    } catch (err) {
      setError("Truck Error: " + err.message);
    } finally {
      setTruckLoading(false);
    }
  };

  const loadBusinessAnalytics = async () => {
    try {
      setAnalyticsLoading(true);
      const [tripsResponse, expensesResponse] = await Promise.all([
        apiFetch(`${API}/analytics/trips`),
        apiFetch(`${API}/analytics/expenses`)
      ]);

      const [tripsData, expensesData] = await Promise.all([
        readResponse(tripsResponse),
        readResponse(expensesResponse)
      ]);

      if (!tripsResponse.ok) {
        throw new Error(
          `Business Trips Error (${tripsResponse.status}): ${
            tripsData.detail || JSON.stringify(tripsData)
          }`
        );
      }
      if (!expensesResponse.ok) {
        throw new Error(
          `Vehicle Expenses Error (${expensesResponse.status}): ${
            expensesData.detail || JSON.stringify(expensesData)
          }`
        );
      }

      setBusinessTrips(Array.isArray(tripsData) ? tripsData : []);
      setVehicleExpenses(Array.isArray(expensesData) ? expensesData : []);
    } catch (err) {
      console.error("Analytics loading error:", err);
      setError("Analytics Error: " + err.message);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadHistory();
      loadEnquiries();
      loadTrucks();
      loadBusinessAnalytics();
    }
    // Load once when the authenticated user changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleLogin = data => {
    sessionStorage.setItem("token", data.token);
    sessionStorage.setItem("username", data.username);
    sessionStorage.setItem("company_name", data.company_name || "");
    setUser({
      token: data.token,
      username: data.username,
      company_name: data.company_name || ""
    });
    setPage("dashboard");
  };

  // Capture this device's current GPS position.
  const getCurrentLocation = () => {
    setError("");
    if (!navigator.geolocation) {
      setError("GPS is not supported by this browser.");
      return;
    }
    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(
      position => {
        setLatitude(String(position.coords.latitude));
        setLongitude(String(position.coords.longitude));
        setLocationLoading(false);
        alert("GPS location captured successfully!");
      },
      err => {
        setLocationLoading(false);
        if (err.code === 1) {
          setError("Location permission denied. Please allow GPS permission.");
        } else if (err.code === 2) {
          setError("Your current location is unavailable.");
        } else {
          setError("Unable to get GPS location. Please try again.");
        }
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  // Register a new truck.
  const registerTruck = async event => {
    event.preventDefault();
    setError("");

    if (!truckNumber.trim() || !currentLocation.trim() || !availableDestination.trim()) {
      setError("Please fill all required truck details.");
      return;
    }

    const capacity = Number(truckCapacityInput);
    if (!Number.isFinite(capacity) || capacity <= 0 || capacity > 100) {
      setError("Truck capacity must be greater than 0 and not more than 100 tonnes.");
      return;
    }
    if ((latitude.trim() && !longitude.trim()) || (!latitude.trim() && longitude.trim())) {
      setError("Please provide both latitude and longitude.");
      return;
    }

    try {
      setRegisteringTruck(true);
      const body = {
        truck_number: truckNumber.trim(),
        truck_type: truckType,
        truck_capacity: capacity,
        current_location: currentLocation.trim(),
        available_destination: availableDestination.trim(),
        latitude: latitude.trim() ? Number(latitude) : null,
        longitude: longitude.trim() ? Number(longitude) : null
      };

      const response = await apiFetch(`${API}/trucks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await readResponse(response);
      if (!response.ok) {
        const detail = Array.isArray(data.detail)
          ? data.detail.map(item => item.msg).join(", ")
          : data.detail;
        throw new Error(detail || "Truck registration failed");
      }

      alert(data.message || "Truck registered successfully!");
      setTruckNumber("");
      setTruckType("Container");
      setTruckCapacityInput(25);
      setCurrentLocation("");
      setAvailableDestination("");
      setLatitude("");
      setLongitude("");
      await loadTrucks();
    } catch (err) {
      setError("Truck Registration Error: " + err.message);
    } finally {
      setRegisteringTruck(false);
    }
  };

  const updateTruckLocation = async truckId => {
    setError("");
    if (!latitude.trim() || !longitude.trim()) {
      setError("First capture GPS location using the GPS button.");
      return;
    }
    try {
      setUpdatingTruckLocation(truckId);
      const response = await apiFetch(`${API}/trucks/${truckId}/location`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          latitude: Number(latitude),
          longitude: Number(longitude)
        })
      });
      const data = await readResponse(response);
      if (!response.ok) throw new Error(data.detail || "Location update failed");
      alert(data.message || "Truck location updated successfully!");
      await loadTrucks();
    } catch (err) {
      setError("Location Update Error: " + err.message);
    } finally {
      setUpdatingTruckLocation(null);
    }
  };

  const saveTruckEdit = async event => {
    event.preventDefault();
    if (!editingTruck) return;

    const capacity = Number(editingTruck.truck_capacity);
    if (!Number.isFinite(capacity) || capacity <= 0 || capacity > 100) {
      setError("Truck capacity must be between 1 and 100 tonnes.");
      return;
    }
    if (
      !editingTruck.truck_number.trim() ||
      !editingTruck.current_location.trim() ||
      !editingTruck.available_destination.trim()
    ) {
      setError("Please fill all required truck details.");
      return;
    }

    try {
      setSavingTruck(editingTruck.id);
      setError("");
      const body = {
        truck_number: editingTruck.truck_number.trim(),
        truck_type: editingTruck.truck_type,
        truck_capacity: capacity,
        current_location: editingTruck.current_location.trim(),
        available_destination: editingTruck.available_destination.trim()
      };
      const response = await apiFetch(`${API}/trucks/${editingTruck.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await readResponse(response);
      if (!response.ok) throw new Error(data.detail || "Truck update failed");
      alert(data.message || "Truck details updated successfully!");
      setEditingTruck(null);
      await loadTrucks();
    } catch (err) {
      setError("Truck Edit Error: " + err.message);
    } finally {
      setSavingTruck(null);
    }
  };

  const deleteTruck = async (truckId, truckNumberValue) => {
    if (!window.confirm(`Are you sure you want to permanently delete truck ${truckNumberValue}?`)) return;
    try {
      setDeletingTruck(truckId);
      setError("");
      const response = await apiFetch(`${API}/trucks/${truckId}`, { method: "DELETE" });
      const data = await readResponse(response);
      if (!response.ok) throw new Error(data.detail || "Truck deletion failed");
      setTrucks(previous => previous.filter(truck => truck.id !== truckId));
      alert(data.message || "Truck deleted successfully!");
    } catch (err) {
      setError("Truck Delete Error: " + err.message);
    } finally {
      setDeletingTruck(null);
    }
  };

  const downloadHistory = async () => {
    try {
      const response = await apiFetch(`${API}/history/download`);
      if (!response.ok) {
        const data = await readResponse(response);
        throw new Error(data.detail || "CSV download failed");
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "truck_prediction_history.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError("CSV Download Error: " + err.message);
    }
  };

  const downloadEnquiriesCSV = () => {
    if (filteredEnquiries.length === 0) {
      alert("No customer enquiries available to download.");
      return;
    }
    const headers = [
      "Enquiry ID", "Customer Name", "Mobile Number", "Pickup Location",
      "Delivery Location", "Goods Type", "Goods Weight", "Truck Capacity",
      "Created At", "Status"
    ];
    const escapeCSV = value => '"' + String(value ?? "").replace(/"/g, '""') + '"';
    const rows = filteredEnquiries.map(item => [
      item.id, item.customer_name, item.mobile_number, item.pickup_location,
      item.delivery_location, item.goods_type, item.goods_weight,
      item.truck_capacity, item.created_at, item.status
    ]);
    const csvContent = [
      headers.map(escapeCSV).join(","),
      ...rows.map(row => row.map(escapeCSV).join(","))
    ].join("\n");
    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;"
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${companyName.replace(/[^a-z0-9]/gi, "_")}_Customer_Enquiries.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  const downloadPDFReport = async () => {
    try {
      setError("");
      const response = await apiFetch(`${API}/analytics/download-pdf`);
      if (!response.ok) {
        const data = await readResponse(response);
        throw new Error(data.detail || "PDF download failed");
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "truck_analytics_report.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError("PDF Download Error: " + err.message);
    }
  };

  const deleteHistoryRecord = async predictionId => {
    if (!window.confirm("Are you sure you want to delete this prediction?")) return;
    try {
      const response = await apiFetch(`${API}/history/${predictionId}`, { method: "DELETE" });
      const data = await readResponse(response);
      if (!response.ok) throw new Error(data.detail || "Delete failed");
      alert("Prediction deleted successfully!");
      await loadHistory();
    } catch (err) {
      setError("Delete Error: " + err.message);
    }
  };

  const checkSuitability = async () => {
    try {
      setError("");
      const response = await apiFetch(`${API}/predict/suitability`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          truck_capacity: Number(truckCapacity),
          cargo_weight: Number(cargoWeight),
          distance: Number(distance),
          route_match: Number(routeMatch)
        })
      });
      const data = await readResponse(response);
      if (!response.ok) throw new Error(data.detail || "Prediction failed");
      setSuitability(data);
      await loadHistory();
    } catch (err) {
      setError("Suitability Error: " + err.message);
    }
  };

  const predictProfit = async () => {
    try {
      setError("");
      const response = await apiFetch(`${API}/predict/profit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          freight: Number(freight),
          fuel_cost: Number(fuelCost),
          other_cost: Number(otherCost)
        })
      });
      const data = await readResponse(response);
      if (!response.ok) throw new Error(data.detail || "Profit prediction failed");
      setProfit(data);
      await loadHistory();
    } catch (err) {
      setError("Profit Error: " + err.message);
    }
  };

  const updateEnquiryStatus = async (enquiryId, newStatus) => {
    if (!window.confirm(`Are you sure you want to change this enquiry to ${newStatus}?`)) return;
    try {
      setUpdatingEnquiry(enquiryId);
      setError("");
      const response = await apiFetch(`${API}/enquiries/${enquiryId}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus })
      });
      const data = await readResponse(response);
      if (!response.ok) throw new Error(data.detail || "Status update failed");
      alert(data.message || "Enquiry status updated successfully!");
      await loadEnquiries();
    } catch (err) {
      setError("Status Update Error: " + err.message);
    } finally {
      setUpdatingEnquiry(null);
    }
  };

  const deleteCustomerEnquiry = async enquiryId => {
    if (!window.confirm(`Are you sure you want to permanently delete enquiry #${enquiryId}?`)) return;
    try {
      setDeletingEnquiry(enquiryId);
      setError("");
      const response = await apiFetch(`${API}/enquiries/${enquiryId}`, { method: "DELETE" });
      const data = await readResponse(response);
      if (!response.ok) throw new Error(data.detail || "Enquiry deletion failed");
      setEnquiries(previous => previous.filter(item => item.id !== enquiryId));
      if (selectedEnquiry?.id === enquiryId) setSelectedEnquiry(null);
      alert(data.message || "Customer enquiry deleted successfully!");
    } catch (err) {
      setError("Enquiry Delete Error: " + err.message);
    } finally {
      setDeletingEnquiry(null);
    }
  };

  const findMatchingTrucks = async enquiryId => {
    try {
      setError("");
      setMatchingLoading(true);
      setMatchingResults(null);
      const response = await apiFetch(`${API}/matching/enquiries/${enquiryId}`);
      const data = await readResponse(response);
      if (!response.ok) throw new Error(data.detail || "Truck matching failed");
      setMatchingResults(data);
    } catch (err) {
      setError("Truck Matching Error: " + err.message);
    } finally {
      setMatchingLoading(false);
    }
  };

  // Filter and dashboard calculations.
  const filteredHistory = history.filter(item => {
    const matchesType = filterType === "All" || item.prediction_type === filterType;
    const searchValue = searchText.toLowerCase();
    const matchesSearch =
      String(item.prediction_type || "").toLowerCase().includes(searchValue) ||
      String(item.input_data || "").toLowerCase().includes(searchValue) ||
      String(item.result || "").toLowerCase().includes(searchValue) ||
      String(item.created_at || "").toLowerCase().includes(searchValue);
    return matchesType && matchesSearch;
  });

  const pickupLocations = [
    ...new Set(enquiries.map(item => item.pickup_location).filter(Boolean))
  ];
  const deliveryLocations = [
    ...new Set(enquiries.map(item => item.delivery_location).filter(Boolean))
  ];

  const filteredEnquiries = enquiries.filter(item => {
    const searchValue = enquirySearch.toLowerCase().trim();
    const matchesSearch = [
      item.customer_name, item.mobile_number, item.pickup_location,
      item.delivery_location, item.goods_type
    ].some(value => String(value || "").toLowerCase().includes(searchValue));
    const matchesPickup = pickupFilter === "All" || item.pickup_location === pickupFilter;
    const matchesDelivery = deliveryFilter === "All" || item.delivery_location === deliveryFilter;
    const matchesStatus = statusFilter === "All" || (item.status || "Pending") === statusFilter;
    return matchesSearch && matchesPickup && matchesDelivery && matchesStatus;
  });

  const pendingCount = enquiries.filter(item => (item.status || "Pending") === "Pending").length;
  const approvedCount = enquiries.filter(item => item.status === "Approved").length;
  const completedCount = enquiries.filter(item => item.status === "Completed").length;

  const totalTrips = businessTrips.length;
  const totalRevenue = businessTrips.reduce(
    (sum, trip) => sum + Number(trip.freight_revenue || 0), 0
  );
  const totalDistance = businessTrips.reduce(
    (sum, trip) => sum + Number(trip.distance_km || 0), 0
  );
  const totalVehicleExpenses = vehicleExpenses.reduce(
    (sum, expense) => sum + Number(expense.amount || 0), 0
  );

  // Diesel estimate uses each trip's recorded mileage; default is 7 km/litre.
  const totalDieselCost = businessTrips.reduce((sum, trip) => {
    const km = Number(trip.distance_km || 0);
    const mileage = Number(trip.mileage || 7);
    const dieselPrice = Number(trip.diesel_price || 0);
    return mileage > 0 ? sum + (km / mileage) * dieselPrice : sum;
  }, 0);

  const totalTollCost = businessTrips.reduce((sum, trip) => {
    return sum + Number(trip.actual_toll ?? trip.toll_estimate ?? 0);
  }, 0);

  // This is trip margin before separately recorded vehicle expenses.
  const tripOperatingMargin = totalRevenue - totalDieselCost - totalTollCost;

  const availableTrucks = trucks.filter(truck => truck.status === "Available").length;
  const bookedTrucks = trucks.filter(truck => truck.status === "Booked").length;
  const inactiveTrucks = trucks.filter(truck => truck.status === "Inactive").length;

  const suitableCount = history.filter(item => {
    try {
      const result = typeof item.result === "string" ? JSON.parse(item.result) : item.result;
      return item.prediction_type === "Suitability" && result?.prediction === 1;
    } catch {
      return false;
    }
  }).length;

  const unsuitableCount = history.filter(item => {
    try {
      const result = typeof item.result === "string" ? JSON.parse(item.result) : item.result;
      return item.prediction_type === "Suitability" && result?.prediction === 0;
    } catch {
      return false;
    }
  }).length;

  const predictedProfitTotal = history
    .filter(item => item.prediction_type === "Profit")
    .reduce((sum, item) => {
      try {
        const result = typeof item.result === "string" ? JSON.parse(item.result) : item.result;
        return sum + Number(result?.estimated_profit || 0);
      } catch {
        return sum;
      }
    }, 0);

  // Home page.
  if (page === "home") {
    return (
      <Home
        onLogin={() => setPage("login")}
        onDashboard={() => setPage(user ? "dashboard" : "login")}
      />
    );
  }

  // Login and signup.
  if (!user) {
    if (page === "signup") {
      return (
        <Signup
          onSignup={() => setPage("login")}
          onShowLogin={() => setPage("login")}
        />
      );
    }
    return <Login onLogin={handleLogin} onShowSignup={() => setPage("signup")} />;
  }

  return (
    <div className="dashboard">
      <aside className="sidebar">
        <h2>🚛 {companyName}</h2>
        <p>Smart Transport System</p>
        <a href="#overview">Dashboard</a>
        <a href="#suitability">Truck Matching</a>
        <a href="#profit">Profit Prediction</a>
        <a href="#truck-location">Truck Location</a>
        <a href="#analytics">Analytics</a>
<a href="#drivers">👨‍✈️ Driver Management</a>
<a href="#history">Prediction History</a>
<a href="#enquiries">Customer Enquiries</a>
        <button onClick={() => setPage("home")}>Visit Home Website</button>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <h1>Smart Transport Dashboard</h1>
            <p>Welcome, {user.username}! | Company: {companyName}</p>
          </div>
          <button className="top-logout-button" onClick={handleLogout}>Logout</button>
        </header>

        {error && (
          <div className="error">
            {error}
            <button onClick={() => setError("")}>Close</button>
          </div>
        )}

        {/* DASHBOARD OVERVIEW */}
        <section id="overview">
          <h2>Dashboard Overview</h2>
          <div className="stats">
            <div className="stat-card"><h3>Total Predictions</h3><h1>{history.length}</h1></div>
            <div className="stat-card"><h3>Suitable Trucks</h3><h1>{suitableCount}</h1></div>
            <div className="stat-card"><h3>Unsuitable Trucks</h3><h1>{unsuitableCount}</h1></div>
            <div className="stat-card"><h3>Predicted Profit</h3><h1>₹{predictedProfitTotal.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</h1></div>
            <div className="stat-card"><h3>Total Enquiries</h3><h1>{enquiries.length}</h1></div>
            <div className="stat-card"><h3>Pending Enquiries</h3><h1>{pendingCount}</h1></div>
            <div className="stat-card"><h3>Registered Trucks</h3><h1>{trucks.length}</h1></div>
            <div className="stat-card"><h3>Available Trucks</h3><h1>{availableTrucks}</h1></div>
            <div className="stat-card"><h3>Booked Trucks</h3><h1>{bookedTrucks}</h1></div>
            <div className="stat-card"><h3>Inactive Trucks</h3><h1>{inactiveTrucks}</h1></div>
            <div className="stat-card"><h3>Total Business Trips</h3><h1>{totalTrips}</h1></div>
            <div className="stat-card"><h3>Freight Revenue</h3><h1>₹{totalRevenue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</h1></div>
            <div className="stat-card"><h3>Total Distance</h3><h1>{totalDistance.toLocaleString("en-IN", { maximumFractionDigits: 0 })} km</h1></div>
            <div className="stat-card"><h3>Recorded Vehicle Expenses</h3><h1>₹{totalVehicleExpenses.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</h1></div>
            <div className="stat-card"><h3>Trip Diesel Cost</h3><h1>₹{totalDieselCost.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</h1></div>
            <div className="stat-card"><h3>Trip Toll Cost</h3><h1>₹{totalTollCost.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</h1></div>
            <div className="stat-card"><h3>Trip Operating Margin</h3><h1>₹{tripOperatingMargin.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</h1></div>
          </div>
          {analyticsLoading && <p>Loading business analytics...</p>}
          <button onClick={loadBusinessAnalytics} disabled={analyticsLoading}>
            {analyticsLoading ? "Refreshing..." : "🔄 Refresh Business Analytics"}
          </button>
        </section>

        {/* SUITABILITY PREDICTION */}
        <section id="suitability" className="panel">
          <h2>🚚 Truck Suitability Prediction</h2>
          <label>Truck Capacity</label>
          <input type="number" value={truckCapacity} onChange={e => setTruckCapacity(e.target.value)} />
          <label>Cargo Weight</label>
          <input type="number" value={cargoWeight} onChange={e => setCargoWeight(e.target.value)} />
          <label>Distance</label>
          <input type="number" value={distance} onChange={e => setDistance(e.target.value)} />
          <label>Route Match (1 = Yes, 0 = No)</label>
          <input type="number" min="0" max="1" value={routeMatch} onChange={e => setRouteMatch(e.target.value)} />
          <button onClick={checkSuitability}>Check Suitability</button>
          {suitability && (
            <div className="result">
              <h3>{suitability.result}</h3>
              <p>Prediction: {suitability.prediction}</p>
            </div>
          )}
        </section>

        {/* PROFIT PREDICTION */}
        <section id="profit" className="panel">
          <h2>💰 Freight Profit Prediction</h2>
          <label>Freight Amount (₹)</label>
          <input type="number" value={freight} onChange={e => setFreight(e.target.value)} />
          <label>Fuel Cost (₹)</label>
          <input type="number" value={fuelCost} onChange={e => setFuelCost(e.target.value)} />
          <label>Other Cost (₹)</label>
          <input type="number" value={otherCost} onChange={e => setOtherCost(e.target.value)} />
          <button onClick={predictProfit}>Predict Profit</button>
          {profit && (
            <div className="result">
              <h3>Estimated Profit</h3>
              <h2>₹{Number(profit.estimated_profit).toLocaleString("en-IN")}</h2>
            </div>
          )}
        </section>

        {/* TRUCK LOCATION AND FLEET */}
        <section id="truck-location" className="panel">
          <h2>📍 Truck Location Management</h2>
          <p>Register your truck and save its current GPS coordinates.</p>
          <form onSubmit={registerTruck}>
            <label>Truck Number</label>
            <input type="text" placeholder="Example: KA01AB1234" value={truckNumber} onChange={e => setTruckNumber(e.target.value)} required />
            <label>Truck Type</label>
            <select value={truckType} onChange={e => setTruckType(e.target.value)}>
              <option value="Container">Container</option>
              <option value="Open Truck">Open Truck</option>
              <option value="Trailer">Trailer</option>
              <option value="Tanker">Tanker</option>
              <option value="Tipper">Tipper</option>
              <option value="Other">Other</option>
            </select>
            <label>Truck Capacity (Tonnes)</label>
            <input type="number" min="1" max="100" value={truckCapacityInput} onChange={e => setTruckCapacityInput(e.target.value)} required />
            <label>Current Location</label>
            <input type="text" placeholder="Example: Virajpet" value={currentLocation} onChange={e => setCurrentLocation(e.target.value)} required />
            <label>Available Destination</label>
            <input type="text" placeholder="Example: Bengaluru" value={availableDestination} onChange={e => setAvailableDestination(e.target.value)} required />
            <h3>GPS Coordinates</h3>
            <button type="button" onClick={getCurrentLocation} disabled={locationLoading}>
              {locationLoading ? "Getting GPS..." : "📍 Get Current GPS Location"}
            </button>
            <label>Latitude</label>
            <input type="number" step="any" placeholder="GPS latitude" value={latitude} onChange={e => setLatitude(e.target.value)} />
            <label>Longitude</label>
            <input type="number" step="any" placeholder="GPS longitude" value={longitude} onChange={e => setLongitude(e.target.value)} />
            {latitude && longitude && <p className="result">GPS captured: {latitude}, {longitude}</p>}
            <button type="submit" disabled={registeringTruck}>
              {registeringTruck ? "Registering..." : "🚛 Register Truck"}
            </button>
          </form>

          <hr />
          <h3>Registered Trucks</h3>
          <button onClick={loadTrucks} disabled={truckLoading}>
            {truckLoading ? "Loading..." : "🔄 Refresh Trucks"}
          </button>
          {truckLoading && <p>Loading trucks...</p>}
          {!truckLoading && trucks.length === 0 && <p>No trucks registered yet.</p>}

          {trucks.map(truck => {
            const hasCoordinates =
              truck.latitude !== null && truck.latitude !== undefined &&
              truck.longitude !== null && truck.longitude !== undefined;
            const mapUrl = hasCoordinates
              ? `https://www.google.com/maps?q=${truck.latitude},${truck.longitude}`
              : null;

            return (
              <div className="history-item" key={truck.id}>
                <h3>🚛 {truck.truck_number}</h3>

                {editingTruck?.id === truck.id && (
                  <form onSubmit={saveTruckEdit} className="panel">
                    <h3>✏️ Edit Truck Details</h3>
                    <label>Truck Number</label>
                    <input value={editingTruck.truck_number} onChange={e => setEditingTruck({ ...editingTruck, truck_number: e.target.value })} required />
                    <label>Truck Type</label>
                    <select value={editingTruck.truck_type} onChange={e => setEditingTruck({ ...editingTruck, truck_type: e.target.value })}>
                      <option value="Container">Container</option>
                      <option value="Open Truck">Open Truck</option>
                      <option value="Trailer">Trailer</option>
                      <option value="Tanker">Tanker</option>
                      <option value="Tipper">Tipper</option>
                      <option value="Other">Other</option>
                    </select>
                    <label>Capacity (Tonnes)</label>
                    <input type="number" min="1" max="100" value={editingTruck.truck_capacity} onChange={e => setEditingTruck({ ...editingTruck, truck_capacity: e.target.value })} required />
                    <label>Current Location</label>
                    <input value={editingTruck.current_location} onChange={e => setEditingTruck({ ...editingTruck, current_location: e.target.value })} required />
                    <label>Available Destination</label>
                    <input value={editingTruck.available_destination} onChange={e => setEditingTruck({ ...editingTruck, available_destination: e.target.value })} required />
                    <button type="submit" disabled={savingTruck === truck.id}>
                      {savingTruck === truck.id ? "Saving..." : "💾 Save Changes"}
                    </button>
                    <button type="button" onClick={() => setEditingTruck(null)} disabled={savingTruck === truck.id}>Cancel</button>
                  </form>
                )}

                <p><b>Truck Type:</b> {truck.truck_type}</p>
                <p><b>Capacity:</b> {truck.truck_capacity} Tonnes</p>
                <p><b>Current Location:</b> {truck.current_location}</p>
                <p><b>Available Destination:</b> {truck.available_destination}</p>
                <p><b>Status:</b> {truck.status}</p>
                {hasCoordinates ? (
                  <>
                    <p><b>Latitude:</b> {truck.latitude}</p>
                    <p><b>Longitude:</b> {truck.longitude}</p>
                    <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="download-button">
                      🗺️ View Location in Google Maps
                    </a>
                  </>
                ) : <p>GPS coordinates not available for this truck.</p>}

                <div>
                  <button type="button" onClick={() => {
                    setError("");
                    setEditingTruck({
                      id: truck.id,
                      truck_number: truck.truck_number || "",
                      truck_type: truck.truck_type || "Container",
                      truck_capacity: truck.truck_capacity,
                      current_location: truck.current_location || "",
                      available_destination: truck.available_destination || ""
                    });
                  }} disabled={savingTruck === truck.id}>✏️ Edit Truck</button>

                  <button onClick={() => updateTruckLocation(truck.id)} disabled={updatingTruckLocation === truck.id}>
                    {updatingTruckLocation === truck.id ? "Updating..." : "📍 Update Location Using GPS"}
                  </button>

                  <button className="delete-button" onClick={() => deleteTruck(truck.id, truck.truck_number)} disabled={deletingTruck === truck.id}>
                    {deletingTruck === truck.id ? "Deleting..." : "🗑️ Delete Truck"}
                  </button>
                </div>
              </div>
            );
          })}
        </section>

        {/* BUSINESS AND PREDICTION ANALYTICS */}
        <section id="analytics">
          <Analytics history={history} />
        </section>
        {/* DRIVER MANAGEMENT */}
<section id="drivers" className="panel">
  <Drivers />
</section>

        {/* PREDICTION HISTORY */}
        <section id="history" className="panel">
          <h2>📋 Prediction History</h2>
          <div className="history-controls">
            <input type="text" placeholder="Search prediction..." value={searchText} onChange={e => setSearchText(e.target.value)} />
            <select value={filterType} onChange={e => setFilterType(e.target.value)}>
              <option value="All">All Predictions</option>
              <option value="Suitability">Suitability</option>
              <option value="Profit">Profit</option>
            </select>
          </div>
          <p>Showing {filteredHistory.length} of {history.length} records</p>
          <button onClick={loadHistory}>Refresh History</button>
          <button className="download-button" onClick={downloadHistory}>Download History CSV</button>
          <button className="pdf-button" onClick={downloadPDFReport}>📄 Download PDF Report</button>
          {loading && <p>Loading history...</p>}
          {filteredHistory.length === 0 ? <p>No matching prediction records found.</p> : (
            filteredHistory.map(item => (
              <div className="history-item" key={item.id}>
                <h3>{item.prediction_type} Prediction</h3>
                <p><b>Input:</b> {typeof item.input_data === "string" ? item.input_data : JSON.stringify(item.input_data)}</p>
                <p><b>Result:</b> {typeof item.result === "string" ? item.result : JSON.stringify(item.result)}</p>
                <small>{item.created_at}</small><br />
                <button className="delete-button" onClick={() => deleteHistoryRecord(item.id)}>Delete</button>
              </div>
            ))
          )}
        </section>

        {/* CUSTOMER ENQUIRIES */}
        <section id="enquiries" className="panel">
          <h2>📦 Customer Transport Enquiries</h2>
          <div className="stats">
            <div className="stat-card"><h3>Total Enquiries</h3><h1>{enquiries.length}</h1></div>
            <div className="stat-card"><h3>Pending</h3><h1>{pendingCount}</h1></div>
            <div className="stat-card"><h3>Approved</h3><h1>{approvedCount}</h1></div>
            <div className="stat-card"><h3>Completed</h3><h1>{completedCount}</h1></div>
          </div>

          <div className="history-controls">
            <button onClick={loadEnquiries} disabled={enquiryLoading}>
              {enquiryLoading ? "Loading..." : "🔄 Refresh Enquiries"}
            </button>
            <button className="download-button" onClick={downloadEnquiriesCSV}>📥 Download Enquiries CSV</button>
          </div>

          <h3>🔍 Search Customer Enquiries</h3>
          <input type="text" placeholder="Search name, mobile, location or goods..." value={enquirySearch} onChange={e => setEnquirySearch(e.target.value)} />

          <div className="history-controls">
            <div>
              <label>Pickup Location</label>
              <select value={pickupFilter} onChange={e => setPickupFilter(e.target.value)}>
                <option value="All">All Pickup Locations</option>
                {pickupLocations.map((location, index) => <option key={index} value={location}>{location}</option>)}
              </select>
            </div>
            <div>
              <label>Delivery Location</label>
              <select value={deliveryFilter} onChange={e => setDeliveryFilter(e.target.value)}>
                <option value="All">All Delivery Locations</option>
                {deliveryLocations.map((location, index) => <option key={index} value={location}>{location}</option>)}
              </select>
            </div>
            <div>
              <label>Enquiry Status</label>
              <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                <option value="All">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <p>Showing {filteredEnquiries.length} of {enquiries.length} enquiries</p>
          {enquiryLoading && <p>Loading customer enquiries...</p>}
          {!enquiryLoading && filteredEnquiries.length === 0 && <p>No customer enquiries found.</p>}

          {filteredEnquiries.map(item => {
            const currentStatus = item.status || "Pending";
            return (
              <div className="history-item" key={item.id}>
                <h3>📦 Enquiry #{item.id}</h3>
                <p><b>Customer Name:</b> {item.customer_name}</p>
                <p><b>Mobile Number:</b> {item.mobile_number}</p>
                <p><b>Pickup Location:</b> {item.pickup_location}</p>
                <p><b>Delivery Location:</b> {item.delivery_location}</p>
                <p><b>Goods Type:</b> {item.goods_type}</p>
                <p><b>Goods Weight:</b> {item.goods_weight} Tonnes</p>
                <p><b>Truck Capacity:</b> {item.truck_capacity} Tonnes</p>
                <p><b>Enquiry Date:</b> {item.created_at}</p>
                <p>
                  <b>Status:</b>{" "}
                  <strong style={{
                    color: currentStatus === "Completed" ? "green" :
                      currentStatus === "Approved" ? "blue" : "orange"
                  }}>{currentStatus}</strong>
                </p>

                <div className="history-controls">
                  <a href={`tel:${item.mobile_number}`} className="download-button">📞 Call Customer</a>
                  <button onClick={() => setSelectedEnquiry(item)}>👁 View Details</button>
                  <button onClick={() => findMatchingTrucks(item.id)} disabled={matchingLoading}>
                    {matchingLoading ? "Finding Trucks..." : "🤖 Find Suitable Trucks"}
                  </button>
                  {currentStatus === "Pending" && (
                    <button onClick={() => updateEnquiryStatus(item.id, "Approved")} disabled={updatingEnquiry === item.id}>
                      {updatingEnquiry === item.id ? "Updating..." : "✅ Approve Enquiry"}
                    </button>
                  )}
                  {currentStatus === "Approved" && (
                    <button onClick={() => updateEnquiryStatus(item.id, "Completed")} disabled={updatingEnquiry === item.id}>
                      {updatingEnquiry === item.id ? "Updating..." : "🏁 Mark as Completed"}
                    </button>
                  )}
                  {currentStatus === "Completed" && <p><strong>✓ This enquiry is completed.</strong></p>}
                  <button className="delete-button" onClick={() => deleteCustomerEnquiry(item.id)} disabled={deletingEnquiry === item.id}>
                    {deletingEnquiry === item.id ? "Deleting..." : "🗑 Delete Enquiry"}
                  </button>
                </div>
              </div>
            );
          })}
        </section>

        {/* AI TRUCK MATCHING RESULTS */}
        {matchingResults && (
          <section className="panel" id="matching-results">
            <h2>🤖 AI Truck Matching Results</h2>
            <p><b>Enquiry ID:</b> {matchingResults.enquiry_id}</p>
            <p><b>Customer:</b> {matchingResults.customer_name}</p>
            <p><b>Pickup:</b> {matchingResults.pickup_location}</p>
            <p><b>Delivery:</b> {matchingResults.delivery_location}</p>
            <p><b>Cargo:</b> {matchingResults.goods_type}</p>
            <p><b>Cargo Weight:</b> {matchingResults.goods_weight} Tonnes</p>
            <div className="stats">
              <div className="stat-card"><h3>Available Trucks Checked</h3><h1>{matchingResults.available_trucks_checked ?? 0}</h1></div>
              <div className="stat-card"><h3>Suitable Trucks</h3><h1>{matchingResults.suitable_trucks_count ?? 0}</h1></div>
            </div>
            <h3>✅ Suitable Trucks</h3>
            {matchingResults.suitable_trucks?.length > 0 ? (
              matchingResults.suitable_trucks.map((truck, index) => (
                <div className="history-item" key={truck.id || index}>
                  <h3>🚛 {truck.truck_number || `Truck ${index + 1}`}</h3>
                  <p><b>Capacity:</b> {truck.truck_capacity} Tonnes</p>
                  <p><b>Current Location:</b> {truck.current_location}</p>
                  <p><b>Available Destination:</b> {truck.available_destination}</p>
                  <p><b>AI Result:</b> Suitable for this cargo</p>
                </div>
              ))
            ) : <p>No suitable trucks found for this enquiry.</p>}

            <h3>❌ Rejected Trucks</h3>
            {matchingResults.rejected_trucks?.length > 0 ? (
              matchingResults.rejected_trucks.map((truck, index) => (
                <div className="history-item" key={truck.id || index}>
                  <h3>🚛 {truck.truck_number || `Truck ${index + 1}`}</h3>
                  <p><b>Reason:</b> {truck.reason || truck.rejection_reason || "Not suitable"}</p>
                </div>
              ))
            ) : <p>No rejected trucks.</p>}
            <button onClick={() => setMatchingResults(null)}>Close Matching Results</button>
          </section>
        )}

        {/* ENQUIRY DETAILS MODAL */}
        {selectedEnquiry && (
          <div
            style={{
              position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)",
              display: "flex", justifyContent: "center", alignItems: "center",
              zIndex: 9999, padding: "15px"
            }}
            onClick={() => setSelectedEnquiry(null)}
          >
            <div
              style={{
                background: "white", color: "#222", padding: "25px",
                borderRadius: "12px", width: "100%", maxWidth: "500px",
                maxHeight: "85vh", overflowY: "auto"
              }}
              onClick={e => e.stopPropagation()}
            >
              <h2>📦 Customer Enquiry Details</h2>
              <p><b>Enquiry ID:</b> {selectedEnquiry.id}</p>
              <p><b>Customer:</b> {selectedEnquiry.customer_name}</p>
              <p><b>Mobile:</b> {selectedEnquiry.mobile_number}</p>
              <p><b>Pickup:</b> {selectedEnquiry.pickup_location}</p>
              <p><b>Delivery:</b> {selectedEnquiry.delivery_location}</p>
              <p><b>Goods:</b> {selectedEnquiry.goods_type}</p>
              <p><b>Goods Weight:</b> {selectedEnquiry.goods_weight} Tonnes</p>
              <p><b>Truck Capacity:</b> {selectedEnquiry.truck_capacity} Tonnes</p>
              <p><b>Date:</b> {selectedEnquiry.created_at}</p>
              <p><b>Status:</b> {selectedEnquiry.status || "Pending"}</p>
              <a href={`tel:${selectedEnquiry.mobile_number}`} className="download-button">📞 Call Customer</a>
              <button onClick={() => setSelectedEnquiry(null)}>Close Details</button>
            </div>
          </div>
        )}

        <footer className="website-footer">
          <h3>{companyName}</h3>
          <p>Smart Transport. Better Business.</p>
          <p>© 2026 {companyName}. All Rights Reserved.</p>
        </footer>
      </main>
    </div>
  );
}

export default App;
