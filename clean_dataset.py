import pandas as pd
import os

# Load datasets
matching = pd.read_csv("dataset/matching_data.csv")
profit = pd.read_csv("dataset/profit_data.csv")

# Clean matching dataset
matching = matching.drop_duplicates()
matching = matching.dropna()

# Clean profit dataset
profit = profit.drop_duplicates()
profit = profit.dropna()

# Validate truck and cargo suitability labels
expected_suitable = (
    (matching["Cargo_Weight"] <= matching["Truck_Capacity"]) &
    (matching["Route_Match"] == 1)
).astype(int)

if not (matching["Suitable"] == expected_suitable).all():
    raise ValueError("Some suitability labels do not match the rules.")

# Validate profit calculations
expected_profit = (
    profit["Freight"] -
    profit["Fuel_Cost"] -
    profit["Other_Cost"]
)

if not (profit["Profit"] == expected_profit).all():
    raise ValueError("Some profit values are incorrect.")

# Save cleaned datasets
os.makedirs("dataset/cleaned", exist_ok=True)

matching.to_csv(
    "dataset/cleaned/matching_cleaned.csv",
    index=False
)

profit.to_csv(
    "dataset/cleaned/profit_cleaned.csv",
    index=False
)

print("DATA CLEANING COMPLETED!")
print("Matching records:", len(matching))
print("Profit records:", len(profit))
print("All validation checks passed!")