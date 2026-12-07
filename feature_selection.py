import pandas as pd

# Load cleaned datasets
matching = pd.read_csv(
    "dataset/cleaned/matching_cleaned.csv"
)

profit = pd.read_csv(
    "dataset/cleaned/profit_cleaned.csv"
)

# MODEL 1: Truck suitability prediction
X_matching = matching[
    ["Truck_Capacity", "Cargo_Weight", "Distance", "Route_Match"]
]

y_matching = matching["Suitable"]

# MODEL 2: Profit prediction
X_profit = profit[
    ["Distance", "Freight", "Fuel_Cost", "Other_Cost"]
]

y_profit = profit["Profit"]

# Display selected features
print("\n===== SUITABILITY MODEL =====")
print("Input features:")
print(X_matching.head())

print("\nTarget:")
print(y_matching.head())

print("\n===== PROFIT PREDICTION MODEL =====")
print("Input features:")
print(X_profit.head())

print("\nTarget:")
print(y_profit.head())

print("\nFEATURE SELECTION COMPLETED!")