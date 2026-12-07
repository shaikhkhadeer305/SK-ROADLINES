import pandas as pd
import numpy as np
import os

# Reproducible sample data
np.random.seed(42)

os.makedirs("dataset/expanded", exist_ok=True)

# --------------------------------
# DATASET 1: TRUCK CARGO MATCHING
# --------------------------------

n = 500

capacity = np.random.choice(
    [10, 15, 20, 25, 30, 35, 40], n
)

cargo_weight = np.random.uniform(2, 45, n).round(2)

distance = np.random.randint(50, 1501, n)

route_match = np.random.choice([0, 1], n)

suitable = (
    (cargo_weight <= capacity) &
    (route_match == 1)
).astype(int)

matching_data = pd.DataFrame({
    "Truck_Capacity": capacity,
    "Cargo_Weight": cargo_weight,
    "Distance": distance,
    "Route_Match": route_match,
    "Suitable": suitable
})

matching_data.to_csv(
    "dataset/expanded/matching_training.csv",
    index=False
)

# --------------------------------
# DATASET 2: FREIGHT PROFIT
# --------------------------------

distance = np.random.randint(50, 1501, n)

freight_rate = np.random.randint(35, 71, n)
freight = distance * freight_rate

fuel_rate = np.random.uniform(15, 25, n)
fuel_cost = (distance * fuel_rate).round(2)

other_cost = np.random.randint(1000, 5001, n)

profit = (
    freight - fuel_cost - other_cost
).round(2)

profit_data = pd.DataFrame({
    "Distance": distance,
    "Freight": freight,
    "Fuel_Cost": fuel_cost,
    "Other_Cost": other_cost,
    "Profit": profit
})

profit_data.to_csv(
    "dataset/expanded/profit_training.csv",
    index=False
)

print("LARGER DATASETS CREATED SUCCESSFULLY!")
print("Matching records:", len(matching_data))
print("Profit records:", len(profit_data))