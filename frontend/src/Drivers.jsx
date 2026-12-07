import React, { useEffect, useState } from "react";
import "./Drivers.css";

const API = "http://127.0.0.1:8000";

const emptyForm = {
  driver_name: "",
  mobile_number: "",
  licence_number: "",
  licence_expiry: "",
  address: "",
  emergency_contact: "",
  truck_id: "",
  status: "Available",
};

function Drivers() {
  const [drivers, setDrivers] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const token = sessionStorage.getItem("token");

  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  async function loadDrivers() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API}/drivers`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to load drivers");
      }

      setDrivers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadTrucks() {
    try {
      const response = await fetch(`${API}/trucks`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to load trucks");
      }

      setTrucks(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadDrivers();
    loadTrucks();
  }, []);

  function handleChange(e) {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();

    setMessage("");
    setError("");

    if (!/^[0-9]{10}$/.test(form.mobile_number)) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }

    if (
      form.emergency_contact &&
      !/^[0-9]{10}$/.test(form.emergency_contact)
    ) {
      setError("Emergency contact must contain exactly 10 digits.");
      return;
    }

    const payload = {
      driver_name: form.driver_name.trim(),
      mobile_number: form.mobile_number,
      licence_number: form.licence_number.trim(),
      licence_expiry: form.licence_expiry,
      address: form.address.trim(),
      emergency_contact: form.emergency_contact || null,
      truck_id: form.truck_id ? Number(form.truck_id) : null,
      status: form.status,
    };

    setSaving(true);

    try {
      const url = editingId
        ? `${API}/drivers/${editingId}`
        : `${API}/drivers`;

      const response = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers,
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to save driver");
      }

      setMessage(
        editingId
          ? "Driver details updated successfully."
          : "Driver registered successfully."
      );

      resetForm();
      await loadDrivers();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function startEdit(driver) {
    setForm({
      driver_name: driver.driver_name || "",
      mobile_number: driver.mobile_number || "",
      licence_number: driver.licence_number || "",
      licence_expiry: driver.licence_expiry || "",
      address: driver.address || "",
      emergency_contact: driver.emergency_contact || "",
      truck_id: driver.truck_id ? String(driver.truck_id) : "",
      status: driver.status || "Available",
    });

    setEditingId(driver.id);
    setMessage("");
    setError("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  async function deleteDriver(driver) {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${driver.driver_name}?`
    );

    if (!confirmed) return;

    setMessage("");
    setError("");

    try {
      const response = await fetch(`${API}/drivers/${driver.id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to delete driver");
      }

      setMessage("Driver deleted successfully.");

      if (editingId === driver.id) {
        resetForm();
      }

      await loadDrivers();
    } catch (err) {
      setError(err.message);
    }
  }

  const availableCount = drivers.filter(
    (driver) => driver.status === "Available"
  ).length;

  const onTripCount = drivers.filter(
    (driver) => driver.status === "On Trip"
  ).length;

  const inactiveCount = drivers.filter(
    (driver) => driver.status === "Inactive"
  ).length;

  return (
    <div className="drivers-page">

      <div className="drivers-header">
        <div>
          <h1>Driver Management</h1>
          <p>
            Manage SK ROADLINES drivers, licences and truck assignments.
          </p>
        </div>

        <button
          className="driver-refresh-btn"
          onClick={() => {
            loadDrivers();
            loadTrucks();
          }}
        >
          ↻ Refresh
        </button>
      </div>

      {/* DRIVER STATISTICS */}

      <div className="driver-stats">

        <div className="driver-stat-card">
          <span>Total Drivers</span>
          <h2>{drivers.length}</h2>
        </div>

        <div className="driver-stat-card available">
          <span>Available</span>
          <h2>{availableCount}</h2>
        </div>

        <div className="driver-stat-card ontrip">
          <span>On Trip</span>
          <h2>{onTripCount}</h2>
        </div>

        <div className="driver-stat-card inactive">
          <span>Inactive</span>
          <h2>{inactiveCount}</h2>
        </div>

      </div>

      {/* ALERTS */}

      {message && (
        <div className="driver-success">
          {message}
        </div>
      )}

      {error && (
        <div className="driver-error">
          {error}
        </div>
      )}

      {/* DRIVER FORM */}

      <div className="driver-form-card">

        <h2>
          {editingId ? "Edit Driver Details" : "Register New Driver"}
        </h2>

        <form onSubmit={handleSubmit}>

          <div className="driver-form-grid">

            <div className="driver-field">
              <label>Driver Name *</label>
              <input
                name="driver_name"
                value={form.driver_name}
                onChange={handleChange}
                placeholder="Enter driver name"
                minLength={2}
                maxLength={100}
                required
              />
            </div>

            <div className="driver-field">
              <label>Mobile Number *</label>
              <input
                name="mobile_number"
                type="tel"
                value={form.mobile_number}
                onChange={handleChange}
                placeholder="10-digit mobile number"
                pattern="[0-9]{10}"
                maxLength={10}
                required
              />
            </div>

            <div className="driver-field">
              <label>Driving Licence Number *</label>
              <input
                name="licence_number"
                value={form.licence_number}
                onChange={handleChange}
                placeholder="Enter licence number"
                minLength={5}
                maxLength={25}
                required
              />
            </div>

            <div className="driver-field">
              <label>Licence Expiry Date *</label>
              <input
                name="licence_expiry"
                type="date"
                value={form.licence_expiry}
                onChange={handleChange}
                required
              />
            </div>

            <div className="driver-field">
              <label>Emergency Contact Number</label>
              <input
                name="emergency_contact"
                type="tel"
                value={form.emergency_contact}
                onChange={handleChange}
                placeholder="10-digit emergency number"
                pattern="[0-9]{10}"
                maxLength={10}
              />
            </div>

            <div className="driver-field">
              <label>Assigned Truck</label>
              <select
                name="truck_id"
                value={form.truck_id}
                onChange={handleChange}
              >
                <option value="">Not Assigned</option>

                {trucks.map((truck) => (
                  <option key={truck.id} value={truck.id}>
                    {truck.truck_number} - {truck.truck_type}
                  </option>
                ))}
              </select>
            </div>

            <div className="driver-field">
              <label>Driver Status *</label>
              <select
                name="status"
                value={form.status}
                onChange={handleChange}
                required
              >
                <option value="Available">Available</option>
                <option value="On Trip">On Trip</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            <div className="driver-field full-width">
              <label>Driver Address</label>
              <textarea
                name="address"
                value={form.address}
                onChange={handleChange}
                placeholder="Enter complete driver address"
                maxLength={300}
                rows={3}
              />
            </div>

          </div>

          <div className="driver-form-actions">

            <button
              type="submit"
              className="driver-save-btn"
              disabled={saving}
            >
              {saving
                ? "Saving..."
                : editingId
                ? "Update Driver"
                : "Register Driver"}
            </button>

            {editingId && (
              <button
                type="button"
                className="driver-cancel-btn"
                onClick={resetForm}
              >
                Cancel Edit
              </button>
            )}

          </div>

        </form>
      </div>

      {/* DRIVER LIST */}

      <div className="driver-list-card">

        <div className="driver-list-header">
          <h2>Registered Drivers</h2>
          <span>{drivers.length} Drivers</span>
        </div>

        {loading ? (
          <p className="driver-empty">Loading drivers...</p>
        ) : drivers.length === 0 ? (
          <p className="driver-empty">
            No drivers registered yet. Register your first driver above.
          </p>
        ) : (

          <div className="driver-table-wrapper">

            <table className="driver-table">

              <thead>
                <tr>
                  <th>Driver</th>
                  <th>Mobile</th>
                  <th>Licence Number</th>
                  <th>Licence Expiry</th>
                  <th>Assigned Truck</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>

                {drivers.map((driver) => (

                  <tr key={driver.id}>

                    <td>
                      <strong>{driver.driver_name}</strong>
                      <small>{driver.address || "Address not provided"}</small>
                    </td>

                    <td>
                      <a href={`tel:${driver.mobile_number}`}>
                        {driver.mobile_number}
                      </a>
                    </td>

                    <td>{driver.licence_number}</td>

                    <td>{driver.licence_expiry}</td>

                    <td>{driver.truck_number || "Not Assigned"}</td>

                    <td>
                      <span
                        className={`driver-status ${
                          driver.status === "Available"
                            ? "status-available"
                            : driver.status === "On Trip"
                            ? "status-ontrip"
                            : "status-inactive"
                        }`}
                      >
                        {driver.status}
                      </span>
                    </td>

                    <td>
                      <div className="driver-actions">

                        <button
                          className="driver-edit-btn"
                          onClick={() => startEdit(driver)}
                        >
                          Edit
                        </button>

                        <button
                          className="driver-delete-btn"
                          onClick={() => deleteDriver(driver)}
                        >
                          Delete
                        </button>

                      </div>
                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}

      </div>

    </div>
  );
}

export default Drivers;