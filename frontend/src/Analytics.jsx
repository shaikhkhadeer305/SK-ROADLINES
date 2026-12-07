import React, { useEffect, useMemo, useState } from "react";

function Analytics({ history = [] }) {
  const API = "http://127.0.0.1:8000";

  // FREIGHT MATCHING STATES
  const [enquiries, setEnquiries] = useState([]);
  const [selectedEnquiry, setSelectedEnquiry] = useState("");
  const [matchingResults, setMatchingResults] = useState(null);
  const [loadingEnquiries, setLoadingEnquiries] = useState(false);
  const [matchingLoading, setMatchingLoading] = useState(false);
  const [message, setMessage] = useState("");

  // BUSINESS ANALYTICS STATES
  const [businessTrips, setBusinessTrips] = useState([]);
  const [vehicleExpenses, setVehicleExpenses] = useState([]);
  const [businessLoading, setBusinessLoading] = useState(false);
  const [businessError, setBusinessError] = useState("");
  const [selectedYear, setSelectedYear] = useState("all");

  const token = () => sessionStorage.getItem("token");

  const money = (value) =>
    Number(value || 0).toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0
    });

  const number = (value) =>
    Number(value || 0).toLocaleString("en-IN");

  // API RESPONSE HANDLER
  const readResponse = async (response) => {
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.detail || `Request failed (${response.status})`
      );
    }

    return data;
  };

  // DATE HELPERS
  const getDate = (value) => {
    if (!value) return null;

    const parts = String(value).slice(0, 10).split("-");

    if (parts.length !== 3) return null;

    const year = Number(parts[0]);
    const month = Number(parts[1]);
    const day = Number(parts[2]);

    if (!year || !month || !day) return null;

    return { year, month, day };
  };

  const getMonthKey = (value) => {
    const date = getDate(value);
    if (!date) return null;

    return `${date.year}-${String(date.month).padStart(2, "0")}`;
  };

  const formatMonth = (key) => {
    const [year, month] = key.split("-");

    return new Date(
      Number(year),
      Number(month) - 1,
      1
    ).toLocaleDateString("en-IN", {
      month: "short",
      year: "numeric"
    });
  };

  // LOAD BUSINESS ANALYTICS
  const loadBusinessAnalytics = async () => {
    const authToken = token();

    if (!authToken) {
      setBusinessError("Please login first.");
      return;
    }

    setBusinessLoading(true);
    setBusinessError("");

    try {
      const headers = {
        Authorization: `Bearer ${authToken}`
      };

      const [tripResponse, expenseResponse] = await Promise.all([
        fetch(`${API}/analytics/trips`, { headers }),
        fetch(`${API}/analytics/expenses`, { headers })
      ]);

      const [tripData, expenseData] = await Promise.all([
        readResponse(tripResponse),
        readResponse(expenseResponse)
      ]);

      setBusinessTrips(Array.isArray(tripData) ? tripData : []);
      setVehicleExpenses(
        Array.isArray(expenseData) ? expenseData : []
      );
    } catch (error) {
      setBusinessError(
        error.message || "Unable to load business analytics."
      );
    } finally {
      setBusinessLoading(false);
    }
  };

  // LOAD CUSTOMER ENQUIRIES
  const loadEnquiries = async () => {
    setLoadingEnquiries(true);
    setMessage("");

    try {
      const authToken = token();

      if (!authToken) {
        setMessage("Please login first.");
        return;
      }

      const response = await fetch(`${API}/enquiries`, {
        headers: {
          Authorization: `Bearer ${authToken}`
        }
      });

      const data = await readResponse(response);
      setEnquiries(Array.isArray(data) ? data : []);
    } catch (error) {
      setMessage(error.message || "Unable to load enquiries.");
    } finally {
      setLoadingEnquiries(false);
    }
  };

  useEffect(() => {
    loadEnquiries();
    loadBusinessAnalytics();
  }, []);

  // FIND MATCHING TRUCKS
  const findMatchingTrucks = async () => {
    if (!selectedEnquiry) {
      setMessage("Please select a customer enquiry.");
      return;
    }

    setMatchingLoading(true);
    setMatchingResults(null);
    setMessage("");

    try {
      const authToken = token();

      if (!authToken) {
        setMessage("Please login first.");
        return;
      }

      const response = await fetch(
        `${API}/matching/enquiries/${selectedEnquiry}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${authToken}`
          }
        }
      );

      const data = await readResponse(response);
      setMatchingResults(data);
    } catch (error) {
      setMessage(error.message || "Truck matching failed.");
    } finally {
      setMatchingLoading(false);
    }
  };

  // PREDICTION ANALYTICS
  const suitabilityRecords = history.filter(
    (item) => item.prediction_type === "Suitability"
  );

  const getResult = (item) => {
    try {
      return typeof item.result === "string"
        ? JSON.parse(item.result)
        : item.result || {};
    } catch {
      return {};
    }
  };

  const suitable = suitabilityRecords.filter(
    (item) => getResult(item).prediction === 1
  ).length;

  const unsuitable = suitabilityRecords.filter(
    (item) => getResult(item).prediction === 0
  ).length;

  const profitCount = history.filter(
    (item) => item.prediction_type === "Profit"
  ).length;

  const chartData = [
    { name: "Suitable Trucks", value: suitable, color: "#16a34a" },
    { name: "Unsuitable Trucks", value: unsuitable, color: "#dc2626" },
    { name: "Profit Predictions", value: profitCount, color: "#2563eb" }
  ];

  const maxValue = Math.max(
    ...chartData.map((item) => item.value),
    1
  );

  // BUSINESS TOTALS
  const totalTrips = businessTrips.length;

  const totalRevenue = businessTrips.reduce(
    (sum, trip) => sum + Number(trip.freight_revenue || 0),
    0
  );

  const totalDistance = businessTrips.reduce(
    (sum, trip) => sum + Number(trip.distance_km || 0),
    0
  );

  const totalExpenses = vehicleExpenses.reduce(
    (sum, expense) => sum + Number(expense.amount || 0),
    0
  );

  // TRIP MARGIN = REVENUE - DIESEL - ACTUAL TOLL
  const calculateTripMargin = (trip) => {
    const distance = Number(trip.distance_km || 0);
    const mileage = Number(trip.mileage || 7);
    const dieselPrice = Number(trip.diesel_price || 0);
    const actualToll = Number(trip.actual_toll || 0);
    const revenue = Number(trip.freight_revenue || 0);

    const fuelCost =
      mileage > 0
        ? (distance / mileage) * dieselPrice
        : 0;

    return {
      fuelCost,
      margin: revenue - fuelCost - actualToll
    };
  };

  const totalFuelCost = businessTrips.reduce(
    (sum, trip) => sum + calculateTripMargin(trip).fuelCost,
    0
  );

  const totalTripMargin = businessTrips.reduce(
    (sum, trip) => sum + calculateTripMargin(trip).margin,
    0
  );

  // AVAILABLE YEARS
  const availableYears = useMemo(() => {
    const years = new Set();

    businessTrips.forEach((trip) => {
      const date = getDate(trip.trip_date);
      if (date) years.add(date.year);
    });

    vehicleExpenses.forEach((expense) => {
      const date = getDate(expense.bill_date);
      if (date) years.add(date.year);
    });

    return Array.from(years).sort((a, b) => b - a);
  }, [businessTrips, vehicleExpenses]);

  // YEAR FILTER
  const filteredTrips = businessTrips.filter((trip) => {
    if (selectedYear === "all") return true;

    const date = getDate(trip.trip_date);
    return date && date.year === Number(selectedYear);
  });

  const filteredExpenses = vehicleExpenses.filter((expense) => {
    if (selectedYear === "all") return true;

    const date = getDate(expense.bill_date);
    return date && date.year === Number(selectedYear);
  });

  // MONTHLY DATA
  const monthlyData = useMemo(() => {
    const grouped = {};

    const addMonth = (key) => {
      if (!key) return null;

      if (!grouped[key]) {
        grouped[key] = {
          key,
          revenue: 0,
          fuel: 0,
          toll: 0,
          margin: 0,
          expenses: 0,
          trips: 0
        };
      }

      return grouped[key];
    };

    filteredTrips.forEach((trip) => {
      const key = getMonthKey(trip.trip_date);
      const item = addMonth(key);

      if (!item) return;

      const calculation = calculateTripMargin(trip);

      item.revenue += Number(trip.freight_revenue || 0);
      item.fuel += calculation.fuelCost;
      item.toll += Number(trip.actual_toll || 0);
      item.margin += calculation.margin;
      item.trips += 1;
    });

    filteredExpenses.forEach((expense) => {
      const key = getMonthKey(expense.bill_date);
      const item = addMonth(key);

      if (!item) return;

      item.expenses += Number(expense.amount || 0);
    });

    return Object.values(grouped).sort(
      (a, b) => a.key.localeCompare(b.key)
    );
  }, [filteredTrips, filteredExpenses]);

  // YEARLY DATA
  const yearlyData = useMemo(() => {
    const grouped = {};

    const addYear = (year) => {
      if (!year) return null;

      if (!grouped[year]) {
        grouped[year] = {
          year,
          revenue: 0,
          margin: 0,
          expenses: 0,
          distance: 0,
          trips: 0
        };
      }

      return grouped[year];
    };

    businessTrips.forEach((trip) => {
      const date = getDate(trip.trip_date);
      if (!date) return;

      const item = addYear(date.year);
      const calculation = calculateTripMargin(trip);

      item.revenue += Number(trip.freight_revenue || 0);
      item.margin += calculation.margin;
      item.distance += Number(trip.distance_km || 0);
      item.trips += 1;
    });

    vehicleExpenses.forEach((expense) => {
      const date = getDate(expense.bill_date);
      if (!date) return;

      const item = addYear(date.year);
      item.expenses += Number(expense.amount || 0);
    });

    return Object.values(grouped).sort(
      (a, b) => a.year - b.year
    );
  }, [businessTrips, vehicleExpenses]);

  // TRUCK-WISE PERFORMANCE
  const truckPerformance = useMemo(() => {
    const grouped = {};

    businessTrips.forEach((trip) => {
      const id = trip.truck_id;
      const key = String(id);

      if (!grouped[key]) {
        grouped[key] = {
          truck_id: id,
          truck_number: trip.truck_number || `Truck ${id}`,
          trips: 0,
          revenue: 0,
          distance: 0,
          margin: 0
        };
      }

      const item = grouped[key];
      const calculation = calculateTripMargin(trip);

      item.trips += 1;
      item.revenue += Number(trip.freight_revenue || 0);
      item.distance += Number(trip.distance_km || 0);
      item.margin += calculation.margin;
    });

    return Object.values(grouped).sort(
      (a, b) => b.revenue - a.revenue
    );
  }, [businessTrips]);

  // DATE WARNING
  const oldDateTrips = businessTrips.filter((trip) => {
    const tripDate = getDate(trip.trip_date);
    const createdDate = getDate(trip.created_at);

    return (
      tripDate &&
      createdDate &&
      tripDate.year !== createdDate.year
    );
  });

  // MATCHING RESULT ARRAYS
  const suitableTrucks = Array.isArray(
    matchingResults?.suitable_trucks
  )
    ? matchingResults.suitable_trucks
    : [];

  const rejectedTrucks = Array.isArray(
    matchingResults?.rejected_trucks
  )
    ? matchingResults.rejected_trucks
    : [];

  // STYLES
  const styles = {
    page: {
      width: "100%",
      color: "#172b45"
    },

    header: {
      background: "linear-gradient(120deg, #102d50, #1e5b96)",
      color: "#ffffff",
      padding: "25px",
      borderRadius: "14px",
      marginBottom: "22px"
    },

    headerTitle: {
      margin: "0 0 8px",
      fontSize: "25px"
    },

    headerText: {
      margin: 0,
      color: "#dbeafe",
      lineHeight: 1.6
    },

    section: {
      background: "#ffffff",
      padding: "22px",
      marginTop: "22px",
      borderRadius: "14px",
      border: "1px solid #e2e8f0",
      boxShadow: "0 4px 15px rgba(15, 35, 65, 0.06)"
    },

    sectionTitle: {
      color: "#123b65",
      fontSize: "21px",
      marginTop: 0,
      marginBottom: "10px"
    },

    sectionText: {
      color: "#64748b",
      lineHeight: 1.6
    },

    summary: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
      gap: "15px",
      margin: "22px 0"
    },

    summaryCard: {
      background: "#f8fafc",
      padding: "20px",
      borderRadius: "12px",
      border: "1px solid #e2e8f0",
      textAlign: "center"
    },

    summaryNumber: {
      fontSize: "27px",
      fontWeight: "800",
      margin: "5px 0",
      color: "#123b65",
      overflowWrap: "anywhere"
    },

    summaryLabel: {
      fontSize: "13px",
      color: "#64748b",
      margin: 0
    },

    chartRow: {
      marginBottom: "22px"
    },

    chartLabel: {
      display: "flex",
      justifyContent: "space-between",
      gap: "10px",
      marginBottom: "9px",
      color: "#334155",
      fontSize: "14px"
    },

    chartBackground: {
      width: "100%",
      height: "14px",
      background: "#e2e8f0",
      borderRadius: "20px",
      overflow: "hidden"
    },

    button: {
      padding: "12px 19px",
      background: "#1d4f85",
      color: "#ffffff",
      border: "none",
      borderRadius: "8px",
      cursor: "pointer",
      margin: "5px 8px 12px 0",
      fontSize: "14px",
      fontWeight: "600"
    },

    input: {
      width: "100%",
      padding: "13px",
      margin: "10px 0 16px",
      borderRadius: "8px",
      border: "1px solid #cbd5e1",
      background: "#f8fafc",
      color: "#172b45",
      boxSizing: "border-box",
      fontSize: "15px"
    },

    truckCard: {
      border: "1px solid #e2e8f0",
      padding: "18px",
      borderRadius: "11px",
      marginTop: "14px",
      background: "#ffffff",
      lineHeight: 1.7
    },

    success: {
      color: "#15803d",
      fontWeight: "700"
    },

    danger: {
      color: "#dc2626",
      fontWeight: "700"
    },

    info: {
      background: "#eff6ff",
      border: "1px solid #bfdbfe",
      padding: "15px",
      borderRadius: "9px",
      marginTop: "15px",
      color: "#1e40af",
      lineHeight: 1.6
    },

    warning: {
      background: "#fff7ed",
      border: "1px solid #fed7aa",
      padding: "15px",
      borderRadius: "9px",
      marginTop: "15px",
      color: "#9a3412",
      lineHeight: 1.6
    },

    message: {
      background: "#fff7ed",
      border: "1px solid #fed7aa",
      color: "#c2410c",
      padding: "12px",
      borderRadius: "8px",
      marginTop: "12px"
    },

    subheading: {
      marginTop: "28px",
      marginBottom: "12px",
      fontSize: "18px"
    },

    tableWrapper: {
      width: "100%",
      overflowX: "auto",
      marginTop: "15px"
    },

    table: {
      width: "100%",
      borderCollapse: "collapse",
      minWidth: "550px",
      fontSize: "14px"
    },

    cell: {
      padding: "12px",
      borderBottom: "1px solid #e2e8f0",
      textAlign: "left"
    },

    // NEW GRAPH STYLES
    comparisonChart: {
      display: "flex",
      flexDirection: "column",
      gap: "15px",
      marginTop: "16px"
    },

    comparisonCard: {
      background: "#f8fafc",
      border: "1px solid #e2e8f0",
      borderRadius: "10px",
      padding: "15px"
    },

    comparisonTitle: {
      fontWeight: "700",
      color: "#123b65",
      marginBottom: "13px"
    },

    metricLine: {
      marginBottom: "12px"
    },

    metricLabel: {
      display: "flex",
      justifyContent: "space-between",
      gap: "8px",
      fontSize: "13px",
      marginBottom: "6px",
      color: "#334155"
    },

    metricTrack: {
      height: "13px",
      background: "#e2e8f0",
      borderRadius: "20px",
      overflow: "hidden"
    },

    metricFill: {
      height: "100%",
      borderRadius: "20px",
      transition: "width 0.5s"
    },

    chartLegend: {
      display: "flex",
      flexWrap: "wrap",
      gap: "16px",
      marginTop: "12px",
      fontSize: "13px",
      color: "#475569"
    }
  };

  // EXISTING BAR
  const renderBar = (label, value, max, color) => (
    <div style={styles.chartRow} key={label}>
      <div style={styles.chartLabel}>
        <strong>{label}</strong>
        <strong>{money(value)}</strong>
      </div>

      <div style={styles.chartBackground}>
        <div
          style={{
            width: `${Math.max(0, (value / max) * 100)}%`,
            height: "100%",
            background: color,
            borderRadius: "20px",
            transition: "width 0.5s"
          }}
        />
      </div>
    </div>
  );

  // GRAPH METRIC
  const renderMetric = (label, value, max, color) => (
    <div style={styles.metricLine} key={label}>
      <div style={styles.metricLabel}>
        <strong>{label}</strong>
        <strong>{money(value)}</strong>
      </div>

      <div style={styles.metricTrack}>
        <div
          style={{
            ...styles.metricFill,
            width: `${Math.max(
              0,
              Math.min(100, (Number(value || 0) / max) * 100)
            )}%`,
            background: color
          }}
        />
      </div>
    </div>
  );

  // MONTHLY / YEARLY COMPARISON CHART
  const renderBusinessComparison = (items, getLabel, getKey) => {
    const maximum = Math.max(
      ...items.flatMap((item) => [
        Number(item.revenue || 0),
        Number(item.margin || 0)
      ]),
      1
    );

    return (
      <div style={styles.comparisonChart}>
        {items.map((item) => (
          <div
            key={getKey(item)}
            style={styles.comparisonCard}
          >
            <div style={styles.comparisonTitle}>
              {getLabel(item)}
            </div>

            {renderMetric(
              "Freight Revenue",
              item.revenue,
              maximum,
              "#2563eb"
            )}

            {renderMetric(
              "Trip Operating Margin",
              item.margin,
              maximum,
              "#16a34a"
            )}
          </div>
        ))}
      </div>
    );
  };

  // TRUCK REVENUE GRAPH
  const renderTruckRevenueChart = () => {
    const maximum = Math.max(
      ...truckPerformance.map((truck) => truck.revenue),
      1
    );

    return (
      <div style={styles.comparisonChart}>
        {truckPerformance.map((truck) => (
          <div
            key={truck.truck_id}
            style={styles.comparisonCard}
          >
            <div style={styles.comparisonTitle}>
              🚛 {truck.truck_number}
            </div>

            {renderMetric(
              "Freight Revenue",
              truck.revenue,
              maximum,
              "#2563eb"
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div style={styles.page}>

      {/* PAGE HEADER */}
      <div style={styles.header}>
        <h2 style={styles.headerTitle}>
          📊 SK ROADLINES Analytics
        </h2>

        <p style={styles.headerText}>
          Monitor truck predictions, business performance and
          freight matching opportunities.
        </p>
      </div>

      {/* BUSINESS ANALYTICS */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>
          💼 Business Analytics
        </h2>

        <p style={styles.sectionText}>
          Track your freight revenue, vehicle expenses, trip
          operating margin and truck performance.
        </p>

        <button
          style={styles.button}
          onClick={loadBusinessAnalytics}
          disabled={businessLoading}
        >
          {businessLoading ? "Loading..." : "↻ Refresh Business Analytics"}
        </button>

        {businessError && (
          <p style={styles.message}>{businessError}</p>
        )}

        {businessLoading && (
          <p style={styles.sectionText}>
            Loading business records...
          </p>
        )}

        {/* SUMMARY CARDS */}
        <div style={styles.summary}>
          <div style={styles.summaryCard}>
            <div style={styles.summaryNumber}>
              {number(totalTrips)}
            </div>
            <p style={styles.summaryLabel}>Total Business Trips</p>
          </div>

          <div style={styles.summaryCard}>
            <div style={styles.summaryNumber}>
              {money(totalRevenue)}
            </div>
            <p style={styles.summaryLabel}>Freight Revenue</p>
          </div>

          <div style={styles.summaryCard}>
            <div style={styles.summaryNumber}>
              {number(totalDistance)} km
            </div>
            <p style={styles.summaryLabel}>Total Distance</p>
          </div>

          <div style={styles.summaryCard}>
            <div style={styles.summaryNumber}>
              {money(totalExpenses)}
            </div>
            <p style={styles.summaryLabel}>Recorded Expenses</p>
          </div>

          <div style={styles.summaryCard}>
            <div style={styles.summaryNumber}>
              {money(totalFuelCost)}
            </div>
            <p style={styles.summaryLabel}>Calculated Trip Diesel Cost</p>
          </div>

          <div style={styles.summaryCard}>
            <div
              style={{
                ...styles.summaryNumber,
                color: totalTripMargin >= 0 ? "#16a34a" : "#dc2626"
              }}
            >
              {money(totalTripMargin)}
            </div>
            <p style={styles.summaryLabel}>
              Estimated Trip Operating Margin
            </p>
          </div>
        </div>

        <div style={styles.info}>
          <strong>How is the trip margin calculated?</strong>
          <p>
            Freight Revenue - Calculated Diesel Cost - Actual Toll.
          </p>
          <p>
            Separately recorded vehicle expenses are displayed
            independently and are not deducted again from this margin.
            This helps avoid possible duplicate diesel accounting.
          </p>
        </div>

        {/* YEAR FILTER */}
        <h3 style={styles.subheading}>
          📅 Select Analytics Year
        </h3>

        <select
          style={styles.input}
          value={selectedYear}
          onChange={(e) => setSelectedYear(e.target.value)}
        >
          <option value="all">All Years</option>

          {availableYears.map((year) => (
            <option key={year} value={String(year)}>
              {year}
            </option>
          ))}
        </select>

        {/* MONTHLY ANALYTICS */}
        <h3 style={styles.subheading}>
          📈 Monthly Business Analytics
        </h3>

        <p style={styles.sectionText}>
          Monthly freight revenue, trip operating margin and
          separately recorded vehicle expenses.
        </p>

        {monthlyData.length > 0 && (
          <>
            <h3 style={styles.subheading}>
              📊 Monthly Revenue vs Operating Margin Chart
            </h3>

            <div style={styles.chartLegend}>
              <span>🔵 Freight Revenue</span>
              <span>🟢 Trip Operating Margin</span>
            </div>

            {renderBusinessComparison(
              monthlyData,
              (item) => formatMonth(item.key),
              (item) => item.key
            )}
          </>
        )}

        {monthlyData.length === 0 ? (
          <p style={styles.sectionText}>
            No monthly business records available.
          </p>
        ) : (
          monthlyData.map((item) => (
            <div
              key={item.key}
              style={{
                ...styles.truckCard,
                marginTop: "16px"
              }}
            >
              <h3 style={{ color: "#123b65", marginTop: 0 }}>
                {formatMonth(item.key)}
              </h3>

              <p style={styles.sectionText}>
                Business trips: {item.trips}
              </p>

              {renderBar(
                "Freight Revenue",
                item.revenue,
                Math.max(item.revenue, 1),
                "#2563eb"
              )}

              {renderBar(
                "Trip Operating Margin",
                item.margin,
                Math.max(item.revenue, 1),
                "#16a34a"
              )}

              {renderBar(
                "Recorded Vehicle Expenses",
                item.expenses,
                Math.max(item.revenue, item.expenses, 1),
                "#ea580c"
              )}
            </div>
          ))
        )}

        {/* YEARLY ANALYTICS */}
        <h3 style={styles.subheading}>
          📊 Yearly Business Analytics
        </h3>

        {yearlyData.length > 0 && (
          <>
            <h3 style={styles.subheading}>
              📈 Yearly Revenue vs Operating Margin Chart
            </h3>

            <div style={styles.chartLegend}>
              <span>🔵 Freight Revenue</span>
              <span>🟢 Trip Operating Margin</span>
            </div>

            {renderBusinessComparison(
              yearlyData,
              (item) => `Financial Year: ${item.year}`,
              (item) => item.year
            )}
          </>
        )}

        {yearlyData.length === 0 ? (
          <p style={styles.sectionText}>
            No yearly business records available.
          </p>
        ) : (
          yearlyData.map((item) => (
            <div
              key={item.year}
              style={styles.truckCard}
            >
              <h3 style={{ color: "#123b65", marginTop: 0 }}>
                Financial Year: {item.year}
              </h3>

              <p style={styles.sectionText}>
                Trips: {item.trips} | Distance: {number(item.distance)} km
              </p>

              {renderBar(
                "Freight Revenue",
                item.revenue,
                Math.max(item.revenue, 1),
                "#2563eb"
              )}

              {renderBar(
                "Trip Operating Margin",
                item.margin,
                Math.max(item.revenue, 1),
                "#16a34a"
              )}

              {renderBar(
                "Recorded Vehicle Expenses",
                item.expenses,
                Math.max(item.revenue, item.expenses, 1),
                "#ea580c"
              )}
            </div>
          ))
        )}

        {/* TRUCK PERFORMANCE */}
        <h3 style={styles.subheading}>
          🚛 Truck-wise Performance
        </h3>

        {truckPerformance.length === 0 ? (
          <p style={styles.sectionText}>
            No truck trip records available.
          </p>
        ) : (
          <>
            <h3 style={styles.subheading}>
              📊 Truck-wise Freight Revenue Chart
            </h3>

            {renderTruckRevenueChart()}

            <div style={styles.tableWrapper}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.cell}>Truck Number</th>
                    <th style={styles.cell}>Trips</th>
                    <th style={styles.cell}>Distance</th>
                    <th style={styles.cell}>Revenue</th>
                    <th style={styles.cell}>Trip Margin</th>
                  </tr>
                </thead>

                <tbody>
                  {truckPerformance.map((truck) => (
                    <tr key={truck.truck_id}>
                      <td style={styles.cell}>
                        <strong>{truck.truck_number}</strong>
                      </td>

                      <td style={styles.cell}>
                        {truck.trips}
                      </td>

                      <td style={styles.cell}>
                        {number(truck.distance)} km
                      </td>

                      <td style={styles.cell}>
                        {money(truck.revenue)}
                      </td>

                      <td style={styles.cell}>
                        {money(truck.margin)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* DATE WARNING */}
        {oldDateTrips.length > 0 && (
          <div style={styles.warning}>
            <strong>⚠️ Trip Date Difference</strong>

            <p>
              {oldDateTrips.length} trip(s) have a trip date whose
              year differs from the date they were created.
            </p>

            <p>
              Your existing December 2020 trips will appear in
              2020 charts, even though they were entered in 2026.
              Their original database dates have not been changed.
            </p>
          </div>
        )}
      </div>

      {/* PREDICTION ANALYTICS */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>
          Prediction Analytics
        </h2>

        <p style={styles.sectionText}>
          Overview of your historical AI prediction records.
        </p>

        <div style={styles.summary}>
          <div style={styles.summaryCard}>
            <div style={styles.summaryNumber}>
              {history.length}
            </div>
            <p style={styles.summaryLabel}>Total Records</p>
          </div>

          <div style={styles.summaryCard}>
            <div style={{ ...styles.summaryNumber, color: "#16a34a" }}>
              {suitable}
            </div>
            <p style={styles.summaryLabel}>Suitable Trucks</p>
          </div>

          <div style={styles.summaryCard}>
            <div style={{ ...styles.summaryNumber, color: "#dc2626" }}>
              {unsuitable}
            </div>
            <p style={styles.summaryLabel}>Unsuitable Trucks</p>
          </div>

          <div style={styles.summaryCard}>
            <div style={{ ...styles.summaryNumber, color: "#2563eb" }}>
              {profitCount}
            </div>
            <p style={styles.summaryLabel}>Profit Predictions</p>
          </div>
        </div>

        <h3 style={{ color: "#123b65", marginTop: "28px" }}>
          Prediction Overview
        </h3>

        {chartData.map((item) => (
          <div key={item.name} style={styles.chartRow}>
            <div style={styles.chartLabel}>
              <strong>{item.name}</strong>
              <strong>{item.value}</strong>
            </div>

            <div style={styles.chartBackground}>
              <div
                style={{
                  width: `${(item.value / maxValue) * 100}%`,
                  height: "100%",
                  background: item.color,
                  borderRadius: "20px",
                  transition: "width 0.5s"
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* AI FREIGHT MATCHING */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>
          🚛 AI Freight Matching System
        </h2>

        <p style={styles.sectionText}>
          Find suitable available trucks using cargo capacity,
          pickup and delivery locations, GPS distance and AI prediction.
        </p>

        <button
          style={styles.button}
          onClick={loadEnquiries}
          disabled={loadingEnquiries}
        >
          {loadingEnquiries ? "Loading..." : "↻ Refresh Enquiries"}
        </button>

        <label>
          <strong>Select Customer Enquiry</strong>
        </label>

        <select
          style={styles.input}
          value={selectedEnquiry}
          onChange={(e) => {
            setSelectedEnquiry(e.target.value);
            setMatchingResults(null);
            setMessage("");
          }}
        >
          <option value="">-- Select Enquiry --</option>

          {enquiries.map((enquiry) => (
            <option key={enquiry.id} value={enquiry.id}>
              {`ID ${enquiry.id} - ${enquiry.customer_name} - ${enquiry.pickup_location} to ${enquiry.delivery_location}`}
            </option>
          ))}
        </select>

        {enquiries.length === 0 && !loadingEnquiries && (
          <p style={styles.sectionText}>
            No customer enquiries found.
          </p>
        )}

        <button
          style={{
            ...styles.button,
            opacity: matchingLoading || !selectedEnquiry ? 0.6 : 1
          }}
          onClick={findMatchingTrucks}
          disabled={matchingLoading || !selectedEnquiry}
        >
          {matchingLoading
            ? "Finding Trucks..."
            : "🔍 Find Matching Trucks"}
        </button>

        {message && (
          <p style={styles.message}>{message}</p>
        )}

        {matchingResults && (
          <div style={{ marginTop: "28px" }}>
            <h2 style={styles.sectionTitle}>
              📋 Freight Matching Results
            </h2>

            <div style={styles.summary}>
              <div style={styles.summaryCard}>
                <div style={styles.summaryNumber}>
                  {matchingResults.available_trucks_checked ?? 0}
                </div>
                <p style={styles.summaryLabel}>Trucks Checked</p>
              </div>

              <div style={styles.summaryCard}>
                <div style={{ ...styles.summaryNumber, color: "#16a34a" }}>
                  {matchingResults.suitable_trucks_count ?? suitableTrucks.length}
                </div>
                <p style={styles.summaryLabel}>Suitable Trucks</p>
              </div>

              <div style={styles.summaryCard}>
                <div style={{ ...styles.summaryNumber, color: "#dc2626" }}>
                  {rejectedTrucks.length}
                </div>
                <p style={styles.summaryLabel}>Rejected Trucks</p>
              </div>
            </div>

            <div style={styles.summary}>
              {[
                ["Enquiry ID", matchingResults.enquiry_id],
                ["Customer", matchingResults.customer_name],
                ["Pickup", matchingResults.pickup_location],
                ["Delivery", matchingResults.delivery_location],
                ["Goods Type", matchingResults.goods_type],
                ["Cargo Weight", `${matchingResults.goods_weight ?? "N/A"} Tonnes`],
                ["Requested Capacity", `${matchingResults.customer_requested_capacity ?? "N/A"} Tonnes`]
              ].map(([label, value]) => (
                <div style={styles.summaryCard} key={label}>
                  <strong>{label}</strong>
                  <p style={styles.sectionText}>{value ?? "N/A"}</p>
                </div>
              ))}
            </div>

            {matchingResults.matching_rule && (
              <div style={styles.info}>
                <strong>Matching Rule</strong>
                <p>{matchingResults.matching_rule}</p>
              </div>
            )}

            <h3 style={{ ...styles.subheading, ...styles.success }}>
              ✅ Suitable Trucks
            </h3>

            {suitableTrucks.length === 0 ? (
              <p>No suitable trucks found for this enquiry.</p>
            ) : (
              suitableTrucks.map((truck) => (
                <div
                  key={truck.truck_id}
                  style={{
                    ...styles.truckCard,
                    borderLeft: "5px solid #16a34a"
                  }}
                >
                  <h3 style={{ color: "#123b65", marginTop: 0 }}>
                    🚛 {truck.truck_number}
                  </h3>

                  <p><strong>Truck ID:</strong> {truck.truck_id}</p>
                  <p><strong>Truck Type:</strong> {truck.truck_type || "N/A"}</p>
                  <p><strong>Truck Capacity:</strong> {truck.truck_capacity} Tonnes</p>
                  <p><strong>Cargo Weight:</strong> {truck.cargo_weight ?? matchingResults.goods_weight} Tonnes</p>
                  <p><strong>Current Location:</strong> {truck.current_location || "N/A"}</p>
                  <p><strong>Available Destination:</strong> {truck.available_destination || "N/A"}</p>
                  <p><strong>Distance to Pickup:</strong> {truck.distance_to_pickup_km ?? "N/A"} KM</p>
                  <p><strong>Pickup Route Match:</strong> {truck.pickup_match ? "Yes ✅" : "No ❌"}</p>
                  <p><strong>Delivery Route Match:</strong> {truck.delivery_match ? "Yes ✅" : "No ❌"}</p>

                  <p style={styles.success}>
                    {truck.matching_status || truck.result || "Truck is suitable"}
                  </p>

                  {truck.ai_prediction !== undefined && (
                    <div style={styles.info}>
                      <strong>AI Model Prediction: </strong>
                      {Number(truck.ai_prediction) === 1
                        ? "Suitable"
                        : "Unsuitable"}

                      {truck.ai_note && <p>{truck.ai_note}</p>}
                    </div>
                  )}
                </div>
              ))
            )}

            <h3 style={{ ...styles.subheading, ...styles.danger }}>
              ❌ Rejected Trucks
            </h3>

            {rejectedTrucks.length === 0 ? (
              <p>
                No rejected trucks. All checked trucks passed the matching rules.
              </p>
            ) : (
              rejectedTrucks.map((truck) => (
                <div
                  key={truck.truck_id}
                  style={{
                    ...styles.truckCard,
                    borderLeft: "5px solid #dc2626"
                  }}
                >
                  <h3 style={{ color: "#123b65", marginTop: 0 }}>
                    {truck.truck_number || `Truck ${truck.truck_id}`}
                  </h3>

                  <p><strong>Truck ID:</strong> {truck.truck_id}</p>

                  <p style={styles.danger}>
                    <strong>Reason:</strong>{" "}
                    {truck.reason || truck.result || "Truck is not suitable"}
                  </p>

                  {truck.current_location && (
                    <p><strong>Current Location:</strong> {truck.current_location}</p>
                  )}

                  {truck.distance_to_pickup_km !== undefined && (
                    <p><strong>Distance to Pickup:</strong> {truck.distance_to_pickup_km} KM</p>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default Analytics;