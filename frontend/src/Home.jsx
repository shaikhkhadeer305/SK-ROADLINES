import React, { useState } from "react";
import "./Home.css";
import LocationMap from "./LocationMap";

function Home({ onLogin, onDashboard }) {
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [pickupLocation, setPickupLocation] = useState("");
  const [deliveryLocation, setDeliveryLocation] = useState("");

  const [pickupCoordinates, setPickupCoordinates] = useState(null);
  const [deliveryCoordinates, setDeliveryCoordinates] = useState(null);

  const handleEnquiry = async (e) => {
  e.preventDefault();

  // CHECK LOGIN TOKEN
  const token = sessionStorage.getItem("token");

  if (!token) {
    setMessage("Please login first to submit a transport enquiry.");
    setMessageType("error");
    onLogin();
    return;
  }

  const form = e.currentTarget;
  const formData = new FormData(form);

  const payload = {
    customer_name: formData.get("customer_name").trim(),
    mobile_number: formData.get("mobile_number").trim(),
    pickup_location: pickupLocation.trim(),
    delivery_location: deliveryLocation.trim(),
    goods_type: formData.get("goods_type").trim(),
    goods_weight: Number(formData.get("goods_weight")),
    truck_capacity: Number(formData.get("truck_capacity")),
    pickup_latitude: pickupCoordinates?.latitude ?? null,
    pickup_longitude: pickupCoordinates?.longitude ?? null,
    delivery_latitude: deliveryCoordinates?.latitude ?? null,
    delivery_longitude: deliveryCoordinates?.longitude ?? null
  };

  if (!payload.pickup_location || !payload.delivery_location) {
    setMessage("Please select pickup and delivery locations.");
    setMessageType("error");
    return;
  }

  if (!pickupCoordinates || !deliveryCoordinates) {
    setMessage("Please select both pickup and delivery locations on the maps.");
    setMessageType("error");
    return;
  }

  if (
    !Number.isFinite(payload.goods_weight) ||
    !Number.isFinite(payload.truck_capacity) ||
    payload.goods_weight <= 0 ||
    payload.truck_capacity <= 0
  ) {
    setMessage("Please enter valid goods weight and truck capacity.");
    setMessageType("error");
    return;
  }

  setSubmitting(true);
  setMessage("");
  setMessageType("");

  try {
    const response = await fetch("http://127.0.0.1:8000/enquiries", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (response.status === 401 || response.status === 403) {
      setMessage("Your login session is invalid or expired. Please login again.");
      setMessageType("error");
      sessionStorage.removeItem("token");
      onLogin();
      return;
    }

    if (!response.ok) {
      throw new Error(
        typeof data.detail === "string"
          ? data.detail
          : JSON.stringify(data.detail || "Submission failed")
      );
    }

    setMessage(
      `Enquiry submitted successfully! Your Enquiry ID is ${
        data.enquiry_id ?? data.id ?? "received"
      }.`
    );

    setMessageType("success");

    form.reset();
    setPickupLocation("");
    setDeliveryLocation("");
    setPickupCoordinates(null);
    setDeliveryCoordinates(null);

  } catch (error) {
    setMessage(error.message || "Unable to connect to backend server.");
    setMessageType("error");
  } finally {
    setSubmitting(false);
  }
};

  const openMap = (coordinates) => {
    if (!coordinates) return;

    const url = `https://www.google.com/maps?q=${coordinates.latitude},${coordinates.longitude}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="website">

      {/* NAVIGATION */}
      <nav className="website-nav">
        <div className="website-brand">
          <div className="brand-icon">SK</div>
          <div>
            <h2>SK ROADLINES</h2>
            <span>SMART LOGISTICS SOLUTIONS</span>
          </div>
        </div>

        <div className="website-links">
          <a href="#home">Home</a>
          <a href="#about">About</a>
          <a href="#services">Services</a>
          <a href="#enquiry">Book Transport</a>
          <a href="#contact">Contact</a>
        </div>

        <div className="website-nav-actions">
          <button className="nav-login" type="button" onClick={onLogin}>
            Login
          </button>
          <button className="nav-dashboard" type="button" onClick={onDashboard}>
            AI Dashboard
          </button>
        </div>
      </nav>

      {/* HERO */}
      <section className="website-hero" id="home">
        <div className="hero-content">
          <span className="hero-tag">
            AI POWERED TRANSPORT MANAGEMENT
          </span>

          <h1>
            Smart Transport.
            <br />
            <span>Better Business.</span>
          </h1>

          <p>
            Connecting freight with the right trucks.
            Reducing empty returns and making logistics smarter
            with Artificial Intelligence.
          </p>

          <div className="hero-actions">
            <button
              type="button"
              onClick={() => {
                document.getElementById("enquiry")?.scrollIntoView({
                  behavior: "smooth"
                });
              }}
            >
              Book Transport
            </button>

            <button
              type="button"
              className="hero-secondary"
              onClick={onDashboard}
            >
              Explore AI Dashboard
            </button>
          </div>

          <div className="hero-features">
            <span>✓ Smart Truck Matching</span>
            <span>✓ GPS Location Tracking</span>
            <span>✓ Freight Management</span>
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-truck-card">
            <div className="truck-symbol">🚛</div>
            <h3>Intelligent Logistics</h3>
            <p>Moving businesses forward</p>

            <div className="hero-stat-row">
              <div>
                <strong>AI</strong>
                <small>Truck Matching</small>
              </div>
              <div>
                <strong>GPS</strong>
                <small>Live Locations</small>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ABOUT */}
      <section className="website-about" id="about">
        <div className="section-heading">
          <span>WHO WE ARE</span>
          <h2>About SK ROADLINES</h2>
        </div>

        <p>
          SK ROADLINES provides reliable transport and logistics
          services. Our goal is to connect customers with suitable
          trucks, manage freight efficiently, and reduce empty truck
          returns using Artificial Intelligence.
        </p>
      </section>

      {/* SERVICES */}
      <section className="website-services" id="services">
        <div className="section-heading">
          <span>WHAT WE OFFER</span>
          <h2>Our Services</h2>
          <p>Smart solutions for modern transportation businesses.</p>
        </div>

        <div className="website-service-grid">
          <div className="website-service-card">
            <div className="service-icon">🚛</div>
            <h3>Truck Matching</h3>
            <p>
              Find suitable trucks for different types of goods
              using intelligent matching.
            </p>
          </div>

          <div className="website-service-card">
            <div className="service-icon">📊</div>
            <h3>Profit Prediction</h3>
            <p>
              Estimate transport profit and operating expenses
              before accepting freight.
            </p>
          </div>

          <div className="website-service-card">
            <div className="service-icon">📈</div>
            <h3>Analytics Dashboard</h3>
            <p>
              View transport predictions and business
              performance in one place.
            </p>
          </div>

          <div className="website-service-card">
            <div className="service-icon">📦</div>
            <h3>Freight Management</h3>
            <p>
              Manage customer freight requirements and
              transport enquiries efficiently.
            </p>
          </div>
        </div>
      </section>

      {/* BOOK TRANSPORT */}
      <section className="website-enquiry" id="enquiry">
        <div className="section-heading">
          <span>GET STARTED</span>
          <h2>Book Your Transport</h2>
          <p>
            Share your freight requirements and select
            pickup and delivery GPS locations.
          </p>
        </div>

        <form className="enquiry-form" onSubmit={handleEnquiry}>

          <h3>Customer Details</h3>

          <label>Customer Name</label>
          <input
            type="text"
            name="customer_name"
            placeholder="Enter customer name"
            minLength="2"
            required
          />

          <label>Mobile Number</label>
          <input
            type="tel"
            name="mobile_number"
            placeholder="Enter 10 digit mobile number"
            pattern="[0-9]{10}"
            maxLength="10"
            required
          />

          <div className="location-section">
            <h3>📍 Pickup Location</h3>

            <input
              type="text"
              name="pickup_location"
              placeholder="Select pickup location on map"
              value={pickupLocation}
              onChange={(e) => {
                setPickupLocation(e.target.value);
                setPickupCoordinates(null);
              }}
              minLength="2"
              required
            />

            <LocationMap
              onLocationSelect={(selected) => {
                setPickupLocation(selected.address);
                setPickupCoordinates(selected);
              }}
            />

            {pickupCoordinates && (
              <div className="location-details">
                <p>✓ Pickup GPS captured successfully!</p>
                <p>
                  Latitude: {pickupCoordinates.latitude.toFixed(6)}
                </p>
                <p>
                  Longitude: {pickupCoordinates.longitude.toFixed(6)}
                </p>

                <button
                  type="button"
                  onClick={() => openMap(pickupCoordinates)}
                >
                  View Pickup on Google Maps
                </button>
              </div>
            )}
          </div>

          <div className="location-section">
            <h3>📍 Delivery Location</h3>

            <input
              type="text"
              name="delivery_location"
              placeholder="Select delivery location on map"
              value={deliveryLocation}
              onChange={(e) => {
                setDeliveryLocation(e.target.value);
                setDeliveryCoordinates(null);
              }}
              minLength="2"
              required
            />

            <LocationMap
              onLocationSelect={(selected) => {
                setDeliveryLocation(selected.address);
                setDeliveryCoordinates(selected);
              }}
            />

            {deliveryCoordinates && (
              <div className="location-details">
                <p>✓ Delivery GPS captured successfully!</p>
                <p>
                  Latitude: {deliveryCoordinates.latitude.toFixed(6)}
                </p>
                <p>
                  Longitude: {deliveryCoordinates.longitude.toFixed(6)}
                </p>

                <button
                  type="button"
                  onClick={() => openMap(deliveryCoordinates)}
                >
                  View Delivery on Google Maps
                </button>
              </div>
            )}
          </div>

          <h3>Goods Details</h3>

          <label>Goods Type</label>
          <input
            type="text"
            name="goods_type"
            placeholder="Example: Cement, Steel, Food"
            minLength="2"
            required
          />

          <label>Goods Weight (Tonnes)</label>
          <input
            type="number"
            name="goods_weight"
            placeholder="Enter goods weight"
            min="0.1"
            step="0.1"
            required
          />

          <label>Required Truck Capacity (Tonnes)</label>
          <input
            type="number"
            name="truck_capacity"
            placeholder="Enter truck capacity"
            min="0.1"
            step="0.1"
            required
          />

          <button
            className="enquiry-submit"
            type="submit"
            disabled={submitting}
          >
            {submitting ? "Submitting..." : "Submit Transport Enquiry"}
          </button>

          {message && (
            <p
              className={`enquiry-message ${messageType}`}
              style={{
                color: messageType === "success" ? "green" : "red",
                fontWeight: "bold",
                marginTop: "15px"
              }}
            >
              {message}
            </p>
          )}
        </form>
      </section>

      {/* CONTACT */}
      <section className="website-contact" id="contact">
        <span>LET'S WORK TOGETHER</span>
        <h2>Need Reliable Transport Services?</h2>

        <p>
          Submit your freight enquiry and let SK ROADLINES
          help with your transportation requirements.
        </p>

        <button
          type="button"
          onClick={() => {
            document.getElementById("enquiry")?.scrollIntoView({
              behavior: "smooth"
            });
          }}
        >
          Book Your Transport
        </button>
      </section>

      {/* FOOTER */}
      <footer className="website-footer">
        <h3>SK ROADLINES</h3>
        <p>Smart Transport. Better Business.</p>
        <p>AI-Based Empty Truck Return and Freight Matching System</p>
        <p>© 2026 SK ROADLINES. All Rights Reserved.</p>
      </footer>

    </div>
  );
}

export default Home;