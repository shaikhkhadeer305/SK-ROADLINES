import pandas as pd

# Load matching dataset
matching = pd.read_csv("dataset/matching_data.csv")

# Load profit dataset
profit = pd.read_csv("dataset/profit_data.csv")

print("\n===== MATCHING DATASET =====")

print("\nDataset Shape:")
print(matching.shape)

print("\nFirst 5 Records:")
print(matching.head())

print("\nColumn Information:")
matching.info()

print("\nMissing Values:")
print(matching.isnull().sum())

print("\nDuplicate Records:")
print(matching.duplicated().sum())

print("\n===== PROFIT DATASET =====")

print("\nDataset Shape:")
print(profit.shape)

print("\nFirst 5 Records:")
print(profit.head())

print("\nMissing Values:")
print(profit.isnull().sum())

print("\nDuplicate Records:")
print(profit.duplicated().sum())

print("\nProfit Statistics:")
print(profit.describe())

print("\nDATASET INSPECTION COMPLETED!")