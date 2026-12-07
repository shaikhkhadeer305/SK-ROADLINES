import pandas as pd
import joblib

# Load trained models
suitability_model = joblib.load(
    "ML_models/suitability_model.pkl"
)

profit_model = joblib.load(
    "ML_models/profit_model.pkl"
)

# =================================
# TEST 1: TRUCK SUITABILITY
# =================================

truck_data = pd.DataFrame([
    {
        "Truck_Capacity": 25,
        "Cargo_Weight": 18,
        "Distance": 570,
        "Route_Match": 1
    },
    {
        "Truck_Capacity": 15,
        "Cargo_Weight": 20,
        "Distance": 650,
        "Route_Match": 0
    }
])

suitability_predictions = suitability_model.predict(
    truck_data
)

print("\n===== TRUCK SUITABILITY RESULTS =====")

for i, prediction in enumerate(suitability_predictions):
    if prediction == 1:
        print(f"Truck {i+1}: Suitable for this cargo")
    else:
        print(f"Truck {i+1}: Not suitable for this cargo")

# =================================
# TEST 2: PROFIT PREDICTION
# =================================

profit_data = pd.DataFrame([
    {
        "Freight": 25000,
        "Fuel_Cost": 8000,
        "Other_Cost": 2000
    }
])

predicted_profit = profit_model.predict(profit_data)

print("\n===== PROFIT PREDICTION RESULT =====")
print("Estimated Profit: ₹", round(predicted_profit[0], 2))

print("\nMODEL TESTING COMPLETED!")