import React, { useEffect, useState } from "react";

const API = "http://127.0.0.1:8000";

function Dashboard() {
  const [trucks, setTrucks] = useState([]);
  const [trips, setTrips] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = sessionStorage.getItem("token");

    async function loadDashboard() {
      try {
        const headers = {
          Authorization: `Bearer ${token}`,
        };

        const endpoints = [
          "/trucks",
          "/business-trips",
          "/vehicle-expenses",
          "/enquiries",
        ];

        const results = await Promise.all(
          endpoints.map(async (endpoint) => {
            const response = await fetch(API + endpoint, { headers });

            if (!response.ok) {
              throw new Error(`Unable to load ${endpoint}`);
            }

            return response.json();
          })
        );

        const getArray = (data) =>
          Array.isArray(data)
            ? data
            : data.trucks ||
              data.trips ||
              data.expenses ||
              data.enquiries ||
              data.data ||
              [];

        setTrucks(getArray(results[0]));
        setTrips(getArray(results[1]));
        setExpenses(getArray(results[2]));
        setEnquiries(getArray(results[3]));
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  const totalExpenses = expenses.reduce((sum, item) => {
    return sum + Number(
      item.amount || item.expense_amount || item.total_expense || 0
    );
  }, 0);

  const completedTrips = trips.filter(
    (trip) =>
      String(trip.status || "").toLowerCase() === "completed"
  ).length;

  const cards = [
    { title: "Total Trucks", value: trucks.length, icon: "🚛" },
    { title: "Total Trips", value: trips.length, icon: "🛣️" },
    { title: "Completed Trips", value: completedTrips, icon: "✅" },
    { title: "Total Enquiries", value: enquiries.length, icon: "📦" },
    {
      title: "Vehicle Expenses",
      value: `₹${totalExpenses.toLocaleString("en-IN")}`,
      icon: "💰",
    },
  ];

  if (loading) {
    return <h2 style={{ padding: 25 }}>Loading Dashboard...</h2>;
  }

  return (
    <div style={styles.page}>
      <h1>SK ROADLINES Dashboard</h1>
      <p>Business Analytics Overview</p>

      {error && (
        <p style={{ color: "red" }}>
          {error}. Please check backend API routes.
        </p>
      )}

      <div style={styles.grid}>
        {cards.map((card) => (
          <div style={styles.card} key={card.title}>
            <div style={{ fontSize: 30 }}>{card.icon}</div>
            <h3>{card.title}</h3>
            <h2>{card.value}</h2>
          </div>
        ))}
      </div>

      <h2 style={{ marginTop: 30 }}>Business Summary</h2>

      <div style={styles.summary}>
        <p>🚛 Registered Trucks: <b>{trucks.length}</b></p>
        <p>🛣️ Business Trips: <b>{trips.length}</b></p>
        <p>📦 Freight Enquiries: <b>{enquiries.length}</b></p>
        <p>💸 Total Vehicle Expenses: <b>₹{totalExpenses.toLocaleString("en-IN")}</b></p>
      </div>
    </div>
  );
}

const styles = {
  page: {
    padding: 25,
    fontFamily: "Arial, sans-serif",
    color: "#222",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 18,
    marginTop: 25,
  },
  card: {
    background: "#ffffff",
    padding: 22,
    borderRadius: 12,
    boxShadow: "0 2px 10px rgba(0,0,0,0.10)",
    borderLeft: "5px solid #2563eb",
  },
  summary: {
    background: "#ffffff",
    padding: 20,
    borderRadius: 12,
    boxShadow: "0 2px 10px rgba(0,0,0,0.10)",
    lineHeight: 2,
  },
};

export default Dashboard;