import pandas as pd
import os

# Create dataset folder
os.makedirs("dataset", exist_ok=True)

# 1. Truck and Cargo Matching Dataset
matching_data = {
    "Truck_Capacity": [25, 20, 15, 30, 25, 18, 32, 20, 25, 15],
    "Cargo_Weight": [18, 15, 20, 25, 22, 12, 28, 10, 30, 14],
    "Distance": [570, 450, 650, 700, 550, 300, 800, 250, 600, 400],
    "Route_Match": [1, 1, 0, 1, 1, 1, 1, 1, 0, 1],
    "Suitable": [1, 1, 0, 1, 1, 1, 1, 1, 0, 1]
}
df1 = pd.DataFrame(matching_data)

# 2. Freight Profit Prediction Dataset
profit_data = {
    "Distance": [570, 450, 650, 700, 550, 300, 800, 250, 600, 400],
    "Freight": [25000, 20000, 30000, 32000, 24000, 15000, 38000, 12000, 28000, 18000],
    "Fuel_Cost": [8000, 6000, 10000, 11000, 7500, 4000, 13000, 3500, 9000, 5500],
    "Other_Cost": [2000, 1500, 2500, 2500, 2000, 1000, 3000, 1000, 2000, 1500],
    "Profit": [15000, 12500, 17500, 18500, 14500, 10000, 22000, 7500, 17000, 11000]
}

df2 = pd.DataFrame(profit_data)

# Save CSV files
df1.to_csv("dataset/matching_data.csv", index=False)
df2.to_csv("dataset/profit_data.csv", index=False)

print("SUCCESS! Both CSV files created.")
print("Matching dataset:", len(df1), "records")
print("Profit dataset:", len(df2), "records")