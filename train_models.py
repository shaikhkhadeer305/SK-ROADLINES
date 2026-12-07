import pandas as pd
import os
import joblib

from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LinearRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    mean_absolute_error,
    mean_squared_error,
    r2_score
)

# Create folder to store trained models
os.makedirs("ML_models", exist_ok=True)

# =====================================
# MODEL 1: TRUCK SUITABILITY
# =====================================

matching = pd.read_csv(
    "dataset/expanded/matching_training.csv"
)

X1 = matching[
    ["Truck_Capacity", "Cargo_Weight", "Distance", "Route_Match"]
]

y1 = matching["Suitable"]

X1_train, X1_test, y1_train, y1_test = train_test_split(
    X1, y1, test_size=0.2, random_state=42,
    stratify=y1
)

classifier = RandomForestClassifier(
    n_estimators=100,
    random_state=42
)

classifier.fit(X1_train, y1_train)

predictions1 = classifier.predict(X1_test)

print("\n===== TRUCK SUITABILITY MODEL =====")
print("Accuracy:", accuracy_score(y1_test, predictions1))
print(classification_report(y1_test, predictions1))

joblib.dump(
    classifier,
    "ML_models/suitability_model.pkl"
)

# =====================================
# MODEL 2: PROFIT PREDICTION
# =====================================

profit = pd.read_csv(
    "dataset/expanded/profit_training.csv"
)

X2 = profit[
    ["Freight", "Fuel_Cost", "Other_Cost"]
]

y2 = profit["Profit"]

X2_train, X2_test, y2_train, y2_test = train_test_split(
    X2, y2, test_size=0.2, random_state=42
)

regressor = LinearRegression()

regressor.fit(X2_train, y2_train)

predictions2 = regressor.predict(X2_test)

mae = mean_absolute_error(y2_test, predictions2)
mse = mean_squared_error(y2_test, predictions2)
rmse = mse ** 0.5
r2 = r2_score(y2_test, predictions2)

print("\n===== PROFIT PREDICTION MODEL =====")
print("MAE:", mae)
print("RMSE:", rmse)
print("R2 Score:", r2)

joblib.dump(
    regressor,
    "ML_models/profit_model.pkl"
)

print("\nBOTH MACHINE LEARNING MODELS TRAINED!")
print("Models saved inside ML_models folder.")