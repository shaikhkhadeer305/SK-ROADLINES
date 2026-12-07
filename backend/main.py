from pathlib import Path
import traceback
import pandas as pd
import joblib
import csv
import io
import json
import math
from datetime import datetime,date 
import uuid

from fastapi import (
    FastAPI, HTTPException, Header, Depends,
    UploadFile, File, Form
)
from fastapi.responses import FileResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, ConfigDict

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
)

from database import (
    get_connection,
    save_prediction,
    get_history,
    delete_prediction,
    save_enquiry,
    get_enquiries,
    update_enquiry_status,
    delete_enquiry,
    save_truck,
    get_trucks,
    update_truck_location,
    update_truck_current_location,
    update_truck_status,
    update_truck_details,
    delete_truck,
    update_truck_mileage,
    save_business_trip,
    get_business_trips,
    save_vehicle_expense,
    get_vehicle_expenses,
    delete_vehicle_expense
)

from auth import (
    register_user,
    login_user,
    verify_token,
    logout_user,
    reset_password
)


# =================================
# FASTAPI APPLICATION
# =================================

app = FastAPI(
    title="AI Based Empty Truck Return and Freight Matching System",
    description="Company-wise Smart Transport Prediction and Enquiry System"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =================================
# LOAD MACHINE LEARNING MODELS
# =================================

ROOT = Path(__file__).resolve().parent.parent

suitability_model = joblib.load(
    ROOT / "ML_models" / "suitability_model.pkl"
)

profit_model = joblib.load(
    ROOT / "ML_models" / "profit_model.pkl"
)


# =================================
# INPUT MODELS
# =================================

class TruckEditInput(BaseModel):
    truck_number: str = Field(min_length=4, max_length=20)
    truck_type: str = Field(min_length=2, max_length=50)
    truck_capacity: float = Field(gt=0, le=100)
    current_location: str = Field(min_length=2, max_length=150)
    available_destination: str = Field(min_length=2, max_length=150)
class TruckInput(BaseModel):
    truck_capacity: float = Field(gt=0)
    cargo_weight: float = Field(gt=0)
    distance: float = Field(gt=0)
    route_match: int = Field(ge=0, le=1)


class ProfitInput(BaseModel):
    freight: float = Field(ge=0)
    fuel_cost: float = Field(ge=0)
    other_cost: float = Field(ge=0)


class SignupInput(BaseModel):
    company_name: str = Field(min_length=2, max_length=100)
    username: str = Field(min_length=3, max_length=30)
    password: str = Field(min_length=8, max_length=128)


class LoginInput(BaseModel):
    username: str = Field(min_length=3, max_length=30)
    password: str = Field(min_length=8, max_length=128)


class ForgotPasswordInput(BaseModel):
    username: str = Field(min_length=3, max_length=30)
    new_password: str = Field(min_length=8, max_length=128)


class EnquiryInput(BaseModel):
    customer_name: str = Field(min_length=2, max_length=100)
    mobile_number: str = Field(pattern=r"^[0-9]{10}$")

    pickup_location: str = Field(min_length=2, max_length=150)
    delivery_location: str = Field(min_length=2, max_length=150)

    goods_type: str = Field(min_length=2, max_length=100)
    goods_weight: float = Field(gt=0)
    truck_capacity: float = Field(gt=0)

    pickup_latitude: float | None = Field(default=None, ge=-90, le=90)
    pickup_longitude: float | None = Field(default=None, ge=-180, le=180)

    delivery_latitude: float | None = Field(default=None, ge=-90, le=90)
    delivery_longitude: float | None = Field(default=None, ge=-180, le=180)

    model_config = ConfigDict()


class EnquiryStatusInput(BaseModel):
    status: str = Field(pattern=r"^(Pending|Approved|Completed)$")


class TruckRegistrationInput(BaseModel):
    truck_number: str = Field(min_length=4, max_length=20)
    truck_type: str = Field(min_length=2, max_length=50)
    truck_capacity: float = Field(gt=0, le=100)
    current_location: str = Field(min_length=2, max_length=150)
    available_destination: str = Field(min_length=2, max_length=150)

    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)

    model_config = ConfigDict()


class TruckLocationInput(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class TruckCurrentLocationInput(BaseModel):
    current_location: str = Field(min_length=2, max_length=150)


class TruckStatusInput(BaseModel):
    status: str = Field(pattern=r"^(Available|Booked|Inactive)$")
# =================================
# DRIVER MANAGEMENT INPUT MODEL
# =================================
class DriverInput(BaseModel):
    driver_name: str = Field(min_length=2, max_length=100)
    mobile_number: str = Field(pattern=r"^[0-9]{10}$")
    licence_number: str = Field(min_length=5, max_length=25)
    licence_expiry: date

    address: str = Field(default="", max_length=300)
    emergency_contact: str | None = Field(
        default=None,
        pattern=r"^[0-9]{10}$"
    )

    truck_id: int | None = Field(default=None, gt=0)

    status: str = Field(
        default="Available",
        pattern=r"^(Available|On Trip|Inactive)$"
    )

# =================================
# BUSINESS ANALYTICS INPUT MODELS
# =================================

class TruckMileageInput(BaseModel):
    mileage: float = Field(gt=0, le=50)


class BusinessTripInput(BaseModel):
    truck_id: int = Field(gt=0)
    pickup_location: str = Field(min_length=2, max_length=150)
    delivery_location: str = Field(min_length=2, max_length=150)
    distance_km: float = Field(gt=0)
    freight_revenue: float = Field(ge=0)
    diesel_price: float = Field(ge=0)
    toll_estimate: float = Field(default=0, ge=0)
    actual_toll: float = Field(default=0, ge=0)
    trip_date: date
    mileage: float | None = Field(default=None, gt=0, le=50)
# =================================
# AUTHENTICATION
# =================================

security = HTTPBearer(auto_error=False)

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    if credentials is None:
        raise HTTPException(
            status_code=401,
            detail="Login required. Authentication token missing."
        )

    user = verify_token(credentials.credentials)

    if user is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired login token. Please login again."
        )

    return user

@app.get("/")
def home():
    return {
        "message": "AI Truck Matching System API is running"
    }


# =================================
# SIGNUP
# =================================

@app.post("/auth/signup")
def signup(data: SignupInput):

    company_name = data.company_name.strip()
    username = data.username.strip()

    if len(company_name) < 2:
        raise HTTPException(
            status_code=400,
            detail="Company name must contain at least 2 characters"
        )

    if len(username) < 3:
        raise HTTPException(
            status_code=400,
            detail="Username must contain at least 3 characters"
        )

    success = register_user(
        username,
        data.password,
        company_name
    )

    if not success:
        raise HTTPException(
            status_code=400,
            detail="Username already exists or signup details are invalid"
        )

    return {
        "message": "Signup successful",
        "company_name": company_name,
        "username": username
    }


# =================================
# LOGIN
# =================================

@app.post("/auth/login")
def login(data: LoginInput):

    result = login_user(
        data.username.strip(),
        data.password
    )

    if result is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid username or password"
        )

    return result


# =================================
# FORGOT PASSWORD
# =================================

@app.post("/auth/forgot-password")
def forgot_password(data: ForgotPasswordInput):

    username = data.username.strip()

    if not username:
        raise HTTPException(
            status_code=400,
            detail="Username cannot be empty"
        )

    success = reset_password(
        username,
        data.new_password
    )

    if not success:
        raise HTTPException(
            status_code=404,
            detail="Username not found"
        )

    return {
        "message": "Password reset successfully. Please login with your new password."
    }


# =================================
# LOGOUT
# =================================

@app.post("/auth/logout")
def logout(
    current_user: dict = Depends(get_current_user),
    authorization: str = Header(default=None)
):

    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Authorization token missing"
        )

    token = authorization.replace("Bearer ", "", 1)
    logout_user(token)

    return {
        "message": "Logout successful",
        "username": current_user["username"]
    }


# =================================
# AI SUITABILITY PREDICTION
# =================================

@app.post("/predict/suitability")
def predict_suitability(
    data: TruckInput,
    current_user: dict = Depends(get_current_user)
):

    input_data = pd.DataFrame([{
        "Truck_Capacity": data.truck_capacity,
        "Cargo_Weight": data.cargo_weight,
        "Distance": data.distance,
        "Route_Match": data.route_match
    }])

    prediction = int(suitability_model.predict(input_data)[0])

    result = {
        "prediction": prediction,
        "result": (
            "Truck is suitable for this cargo"
            if prediction == 1
            else "Truck is not suitable for this cargo"
        )
    }

    save_prediction(
        current_user["user_id"],
        "Suitability",
        data.model_dump(),
        result
    )

    return result


# =================================
# AI PROFIT PREDICTION
# =================================

@app.post("/predict/profit")
def predict_profit(
    data: ProfitInput,
    current_user: dict = Depends(get_current_user)
):

    input_data = pd.DataFrame([{
        "Freight": data.freight,
        "Fuel_Cost": data.fuel_cost,
        "Other_Cost": data.other_cost
    }])

    prediction = float(profit_model.predict(input_data)[0])

    result = {
        "estimated_profit": round(prediction, 2),
        "currency": "INR"
    }

    save_prediction(
        current_user["user_id"],
        "Profit",
        data.model_dump(),
        result
    )

    return result


# =================================
# PREDICTION HISTORY
# =================================

@app.get("/history")
def prediction_history(
    current_user: dict = Depends(get_current_user)
):
    return get_history(current_user["user_id"])
# ==========================================
# COMPANY DASHBOARD STATISTICS API
# ==========================================

@app.get("/dashboard/stats")
def dashboard_statistics(
    current_user: dict = Depends(get_current_user)
):
    try:
        # Get logged-in company user ID
        user_id = current_user["user_id"]

        # Get company-wise records from database
        trucks = get_trucks(user_id)
        enquiries = get_enquiries(user_id)
        predictions = get_history(user_id)

        # ==================================
        # TRUCK STATISTICS
        # ==================================

        total_trucks = len(trucks)

        available_trucks = 0
        booked_trucks = 0
        inactive_trucks = 0

        for truck in trucks:
            status = truck["status"]

            if status == "Available":
                available_trucks += 1

            elif status == "Booked":
                booked_trucks += 1

            elif status == "Inactive":
                inactive_trucks += 1

        # ==================================
        # ENQUIRY STATISTICS
        # ==================================

        total_enquiries = len(enquiries)

        pending_enquiries = 0
        approved_enquiries = 0
        completed_enquiries = 0

        for enquiry in enquiries:
            status = enquiry["status"]

            if status == "Pending":
                pending_enquiries += 1

            elif status == "Approved":
                approved_enquiries += 1

            elif status == "Completed":
                completed_enquiries += 1

        # ==================================
        # AI PREDICTION STATISTICS
        # ==================================

        total_predictions = len(predictions)

        suitability_predictions = 0
        profit_predictions = 0

        suitable_predictions = 0
        unsuitable_predictions = 0

        total_estimated_profit = 0.0

        for prediction in predictions:

            prediction_type = prediction["prediction_type"]

            # Read prediction result
            result = prediction["result"]

            # Convert JSON string into dictionary
            if isinstance(result, str):
                try:
                    result = json.loads(result)
                except (json.JSONDecodeError, TypeError):
                    result = {}

            if not isinstance(result, dict):
                result = {}

            # Suitability prediction
            if prediction_type == "Suitability":

                suitability_predictions += 1

                if result.get("prediction") == 1:
                    suitable_predictions += 1

                elif result.get("prediction") == 0:
                    unsuitable_predictions += 1

            # Profit prediction
            elif prediction_type == "Profit":

                profit_predictions += 1

                try:
                    estimated_profit = float(
                        result.get("estimated_profit", 0) or 0
                    )
                    total_estimated_profit += estimated_profit

                except (ValueError, TypeError):
                    pass

        # ==================================
        # FINAL DASHBOARD RESPONSE
        # ==================================

        return {
            "company_name": current_user.get("company_name"),
            "username": current_user["username"],

            "trucks": {
                "total": total_trucks,
                "available": available_trucks,
                "booked": booked_trucks,
                "inactive": inactive_trucks
            },

            "enquiries": {
                "total": total_enquiries,
                "pending": pending_enquiries,
                "approved": approved_enquiries,
                "completed": completed_enquiries
            },

            "predictions": {
                "total": total_predictions,
                "suitability": suitability_predictions,
                "profit": profit_predictions,
                "suitable": suitable_predictions,
                "unsuitable": unsuitable_predictions,
                "total_estimated_profit": round(
                    total_estimated_profit, 2
                )
            }
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Dashboard statistics error: {str(e)}"
        )


@app.get("/history/download")
def download_history(
    current_user: dict = Depends(get_current_user)
):

    records = get_history(current_user["user_id"])

    output = io.StringIO()
    writer = csv.writer(output)

    writer.writerow([
        "ID", "Prediction Type", "Input Data",
        "Result", "Created At"
    ])

    for row in records:
        writer.writerow([
            row["id"],
            row["prediction_type"],
            row["input_data"],
            row["result"],
            row["created_at"]
        ])

    output.seek(0)

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition":
            "attachment; filename=truck_prediction_history.csv"
        }
    )


@app.delete("/history/{prediction_id}")
def delete_history_record(
    prediction_id: int,
    current_user: dict = Depends(get_current_user)
):

    deleted = delete_prediction(
        current_user["user_id"],
        prediction_id
    )

    if not deleted:
        raise HTTPException(
            status_code=404,
            detail="Prediction record not found"
        )

    return {
        "message": "Prediction deleted successfully",
        "deleted_id": prediction_id
    }


# =================================
# PDF ANALYTICS REPORT
# =================================

@app.get("/analytics/download-pdf")
def download_analytics_pdf(
    current_user: dict = Depends(get_current_user)
):

    records = get_history(current_user["user_id"])

    total_predictions = len(records)
    suitability_count = 0
    profit_count = 0
    suitable_count = 0
    unsuitable_count = 0
    total_profit = 0.0

    for row in records:

        try:
            result = json.loads(row["result"])
        except (json.JSONDecodeError, TypeError):
            result = {}

        if row["prediction_type"] == "Suitability":

            suitability_count += 1

            if result.get("prediction") == 1:
                suitable_count += 1
            elif result.get("prediction") == 0:
                unsuitable_count += 1

        elif row["prediction_type"] == "Profit":

            profit_count += 1

            total_profit += float(
                result.get("estimated_profit", 0) or 0
            )

    pdf_buffer = io.BytesIO()

    document = SimpleDocTemplate(
        pdf_buffer,
        pagesize=A4,
        rightMargin=45,
        leftMargin=45,
        topMargin=45,
        bottomMargin=45
    )

    styles = getSampleStyleSheet()

    company_name = current_user.get("company_name") or "Company"

    story = [
        Paragraph(
            "AI Based Empty Truck Return and Freight Matching System",
            styles["Title"]
        ),
        Spacer(1, 12),
        Paragraph(
            "Analytics and Prediction Report",
            styles["Heading2"]
        ),
        Spacer(1, 8),
        Paragraph(
            f"Company: {company_name}",
            styles["Normal"]
        ),
        Paragraph(
            f"Username: {current_user['username']}",
            styles["Normal"]
        ),
        Paragraph(
            "Report Generated: "
            + datetime.now().strftime("%d-%m-%Y %I:%M %p"),
            styles["Normal"]
        ),
        Spacer(1, 20)
    ]

    summary_data = [
        ["Analytics", "Total"],
        ["Total Predictions", str(total_predictions)],
        ["Suitability Predictions", str(suitability_count)],
        ["Profit Predictions", str(profit_count)],
        ["Suitable Trucks", str(suitable_count)],
        ["Unsuitable Trucks", str(unsuitable_count)],
        [
            "Total Estimated Profit",
            "INR " + format(total_profit, ",.2f")
        ]
    ]

    summary_table = Table(
        summary_data,
        colWidths=[3.5 * inch, 2.2 * inch]
    )

    summary_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E3A8A")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("PADDING", (0, 0), (-1, -1), 9),
        ("BACKGROUND", (0, 1), (-1, -1), colors.whitesmoke),
    ]))

    story.extend([
        summary_table,
        Spacer(1, 25),
        Paragraph(
            "Prediction History Summary",
            styles["Heading2"]
        )
    ])

    history_data = [["ID", "Type", "Date"]]

    for row in records:
        history_data.append([
            str(row["id"]),
            str(row["prediction_type"]),
            str(row["created_at"])
        ])

    if not records:
        history_data.append([
            "-", "No predictions available", "-"
        ])

    history_table = Table(
        history_data,
        colWidths=[0.6 * inch, 2.0 * inch, 3.1 * inch],
        repeatRows=1
    )

    history_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#15803D")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("PADDING", (0, 0), (-1, -1), 7),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]))

    story.extend([
        history_table,
        Spacer(1, 20),
        Paragraph(
            "This report is generated automatically by the AI Truck Matching System.",
            styles["Italic"]
        )
    ])

    document.build(story)
    pdf_buffer.seek(0)

    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition":
            "attachment; filename=truck_analytics_report.pdf"
        }
    )


# =================================
# CUSTOMER ENQUIRIES WITH GPS
# COMPANY-WISE DATA ISOLATION
# =================================

@app.post("/enquiries")
def create_enquiry(
    data: EnquiryInput,
    current_user: dict = Depends(get_current_user)
):

    if (
        (data.pickup_latitude is None)
        != (data.pickup_longitude is None)
    ):
        raise HTTPException(
            status_code=422,
            detail="Provide both pickup latitude and longitude"
        )

    if (
        (data.delivery_latitude is None)
        != (data.delivery_longitude is None)
    ):
        raise HTTPException(
            status_code=422,
            detail="Provide both delivery latitude and longitude"
        )

    enquiry_id = save_enquiry(
        current_user["user_id"],
        customer_name=data.customer_name.strip(),
        mobile_number=data.mobile_number,
        pickup_location=data.pickup_location.strip(),
        delivery_location=data.delivery_location.strip(),
        goods_type=data.goods_type.strip(),
        goods_weight=data.goods_weight,
        truck_capacity=data.truck_capacity,
        pickup_latitude=data.pickup_latitude,
        pickup_longitude=data.pickup_longitude,
        delivery_latitude=data.delivery_latitude,
        delivery_longitude=data.delivery_longitude
    )

    return {
        "message": "Transport enquiry submitted successfully",
        "enquiry_id": enquiry_id
    }


@app.get("/enquiries")
def view_enquiries(
    current_user: dict = Depends(get_current_user)
):

    records = get_enquiries(current_user["user_id"])
    result = []

    for row in records:

        pickup_url = None
        delivery_url = None

        if (
            row["pickup_latitude"] is not None
            and row["pickup_longitude"] is not None
        ):
            pickup_url = (
                "https://www.google.com/maps?q="
                f"{row['pickup_latitude']},{row['pickup_longitude']}"
            )

        if (
            row["delivery_latitude"] is not None
            and row["delivery_longitude"] is not None
        ):
            delivery_url = (
                "https://www.google.com/maps?q="
                f"{row['delivery_latitude']},{row['delivery_longitude']}"
            )

        result.append({
            "id": row["id"],
            "customer_name": row["customer_name"],
            "mobile_number": row["mobile_number"],
            "pickup_location": row["pickup_location"],
            "delivery_location": row["delivery_location"],
            "goods_type": row["goods_type"],
            "goods_weight": row["goods_weight"],
            "truck_capacity": row["truck_capacity"],
            "created_at": row["created_at"],
            "status": row["status"],
            "pickup_latitude": row["pickup_latitude"],
            "pickup_longitude": row["pickup_longitude"],
            "delivery_latitude": row["delivery_latitude"],
            "delivery_longitude": row["delivery_longitude"],
            "pickup_maps_url": pickup_url,
            "delivery_maps_url": delivery_url
        })

    return result


# =================================
# AI FREIGHT MATCHING SYSTEM
# =================================

def calculate_distance_km(lat1, lon1, lat2, lon2):

    earth_radius = 6371

    lat1 = math.radians(float(lat1))
    lon1 = math.radians(float(lon1))
    lat2 = math.radians(float(lat2))
    lon2 = math.radians(float(lon2))

    dlat = lat2 - lat1
    dlon = lon2 - lon1

    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(lat1)
        * math.cos(lat2)
        * math.sin(dlon / 2) ** 2
    )

    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

    return earth_radius * c


def normalize_location(location):

    location = str(location or "").lower().strip()

    replacements = {
        "bengaluru": "bangalore",
        "mysuru": "mysore",
        "rangareddy": "ranga reddy"
    }

    for old, new in replacements.items():
        location = location.replace(old, new)

    return " ".join(
        "".join(
            character if character.isalnum() else " "
            for character in location
        ).split()
    )


def location_matches(truck_location, customer_location):

    truck_location = normalize_location(truck_location)
    customer_location = normalize_location(customer_location)

    if not truck_location or not customer_location:
        return False

    truck_words = set(truck_location.split())
    customer_words = set(customer_location.split())

    return (
        truck_location in customer_location
        or customer_location in truck_location
        or bool(truck_words.intersection(customer_words))
    )


@app.get("/matching/enquiries/{enquiry_id}")
def match_trucks_with_enquiry(
    enquiry_id: int,
    current_user: dict = Depends(get_current_user)
):
    enquiries = get_enquiries(current_user["user_id"])

    enquiry = next(
        (row for row in enquiries if row["id"] == enquiry_id),
        None
    )

    if enquiry is None:
        raise HTTPException(
            status_code=404,
            detail="Customer enquiry not found"
        )

    cargo_weight = float(enquiry["goods_weight"])
    pickup_location = enquiry["pickup_location"]
    delivery_location = enquiry["delivery_location"]

    pickup_latitude = enquiry["pickup_latitude"]
    pickup_longitude = enquiry["pickup_longitude"]

    trucks = get_trucks(current_user["user_id"])

    matches = []
    rejected_trucks = []
    available_count = 0

    for truck in trucks:

        if truck["status"] != "Available":
            continue

        available_count += 1

        truck_capacity = float(truck["truck_capacity"])

        pickup_match = location_matches(
            truck["current_location"],
            pickup_location
        )

        delivery_match = location_matches(
            truck["available_destination"],
            delivery_location
        )

        if truck_capacity < cargo_weight:
            rejected_trucks.append({
                "truck_id": truck["id"],
                "truck_number": truck["truck_number"],
                "reason": "Truck capacity is less than cargo weight"
            })
            continue

        if not pickup_match or not delivery_match:
            rejected_trucks.append({
                "truck_id": truck["id"],
                "truck_number": truck["truck_number"],
                "current_location": truck["current_location"],
                "available_destination": truck["available_destination"],
                "pickup_match": pickup_match,
                "delivery_match": delivery_match,
                "reason": "Pickup or delivery location does not match"
            })
            continue

        if (
            truck["latitude"] is None
            or truck["longitude"] is None
            or pickup_latitude is None
            or pickup_longitude is None
        ):
            rejected_trucks.append({
                "truck_id": truck["id"],
                "truck_number": truck["truck_number"],
                "reason": "GPS coordinates are unavailable"
            })
            continue

        distance = calculate_distance_km(
            truck["latitude"],
            truck["longitude"],
            pickup_latitude,
            pickup_longitude
        )

        model_input = pd.DataFrame([{
            "Truck_Capacity": truck_capacity,
            "Cargo_Weight": cargo_weight,
            "Distance": max(distance, 0.1),
            "Route_Match": 1
        }])

        ai_prediction = int(
            suitability_model.predict(model_input)[0]
        )

        truck_result = {
            "truck_id": truck["id"],
            "truck_number": truck["truck_number"],
            "truck_type": truck["truck_type"],
            "truck_capacity": truck_capacity,
            "cargo_weight": cargo_weight,
            "current_location": truck["current_location"],
            "available_destination": truck["available_destination"],
            "pickup_match": pickup_match,
            "delivery_match": delivery_match,
            "route_match": 1,
            "distance_to_pickup_km": round(distance, 2),
            "ai_prediction": ai_prediction
        }

        if ai_prediction == 1:

            truck_result.update({
                "result": "Truck is suitable for this cargo",
                "matching_status": "Eligible",
                "ai_note": "AI model predicts suitable"
            })

            matches.append(truck_result)

        else:

            truck_result.update({
                "result": "Truck is not suitable for this cargo",
                "matching_status": "Rejected",
                "ai_note": "AI model predicts unsuitable"
            })

            truck_result["reason"] = (
                "AI model predicts that this truck is unsuitable"
            )

            rejected_trucks.append(truck_result)

    matches.sort(
        key=lambda truck: truck["distance_to_pickup_km"]
    )

    return {
        "message": "Freight matching completed successfully",
        "enquiry_id": enquiry_id,
        "customer_name": enquiry["customer_name"],
        "pickup_location": pickup_location,
        "delivery_location": delivery_location,
        "goods_type": enquiry["goods_type"],
        "goods_weight": cargo_weight,
        "customer_requested_capacity": enquiry["truck_capacity"],
        "matching_rule": (
            "Truck capacity must be greater than or equal to cargo weight, "
            "pickup and delivery locations must match, GPS must be available, "
            "and AI must predict suitability"
        ),
        "available_trucks_checked": available_count,
        "suitable_trucks_count": len(matches),
        "suitable_trucks": matches,
        "rejected_trucks": rejected_trucks
    }


# =================================
# ENQUIRY STATUS AND DELETE
# COMPANY-WISE DATA ISOLATION
# =================================

@app.put("/enquiries/{enquiry_id}/status")
def change_enquiry_status(
    enquiry_id: int,
    data: EnquiryStatusInput,
    current_user: dict = Depends(get_current_user)
):

    updated = update_enquiry_status(
        current_user["user_id"],
        enquiry_id,
        data.status
    )

    if not updated:
        raise HTTPException(
            status_code=404,
            detail="Enquiry not found"
        )

    return {
        "message": "Enquiry status updated successfully",
        "enquiry_id": enquiry_id,
        "status": data.status
    }


@app.delete("/enquiries/{enquiry_id}")
def remove_enquiry(
    enquiry_id: int,
    current_user: dict = Depends(get_current_user)
):

    deleted = delete_enquiry(
        current_user["user_id"],
        enquiry_id
    )

    if not deleted:
        raise HTTPException(
            status_code=404,
            detail="Enquiry not found"
        )

    return {
        "message": "Customer enquiry deleted successfully",
        "deleted_id": enquiry_id
    }


# =================================
# TRUCK REGISTRATION AND LOCATION
# =================================

@app.post("/trucks")
def register_truck(
    data: TruckRegistrationInput,
    current_user: dict = Depends(get_current_user)
):

    if (data.latitude is None) != (data.longitude is None):
        raise HTTPException(
            status_code=422,
            detail="Provide both latitude and longitude, or leave both empty"
        )

    try:
        truck_id = save_truck(
            current_user["user_id"],
            data.truck_number,
            data.truck_type,
            data.truck_capacity,
            data.current_location,
            data.available_destination,
            data.latitude,
            data.longitude
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc)
        )

    if truck_id is None:
        raise HTTPException(
            status_code=409,
            detail="This truck number is already registered"
        )

    return {
        "message": "Truck registered successfully",
        "truck_id": truck_id
    }


@app.get("/trucks")
def view_trucks(
    current_user: dict = Depends(get_current_user)
):

    records = get_trucks(current_user["user_id"])
    result = []

    for row in records:

        maps_url = None

        if row["latitude"] is not None and row["longitude"] is not None:
            maps_url = (
                "https://www.google.com/maps?q="
                f"{row['latitude']},{row['longitude']}"
            )

        result.append({
            "id": row["id"],
            "truck_number": row["truck_number"],
            "truck_type": row["truck_type"],
            "truck_capacity": row["truck_capacity"],
            "current_location": row["current_location"],
            "available_destination": row["available_destination"],
            "status": row["status"],
            "created_at": row["created_at"],
            "latitude": row["latitude"],
            "longitude": row["longitude"],
            "google_maps_url": maps_url
        })

    return result


@app.put("/trucks/{truck_id}/location")
def change_truck_location(
    truck_id: int,
    data: TruckLocationInput,
    current_user: dict = Depends(get_current_user)
):

    updated = update_truck_location(
        current_user["user_id"],
        truck_id,
        data.latitude,
        data.longitude
    )

    if not updated:
        raise HTTPException(
            status_code=404,
            detail="Truck not found"
        )

    return {
        "message": "Truck location updated successfully",
        "truck_id": truck_id,
        "latitude": data.latitude,
        "longitude": data.longitude,
        "google_maps_url": (
            f"https://www.google.com/maps?q={data.latitude},{data.longitude}"
        )
    }


# =================================
# UPDATE TRUCK CURRENT LOCATION TEXT
# =================================

@app.put("/trucks/{truck_id}/current-location")
def change_truck_current_location(
    truck_id: int,
    data: TruckCurrentLocationInput,
    current_user: dict = Depends(get_current_user)
):

    current_location = data.current_location.strip()

    updated = update_truck_current_location(
        current_user["user_id"],
        truck_id,
        current_location
    )

    if not updated:
        raise HTTPException(
            status_code=404,
            detail="Truck not found"
        )

    return {
        "message": "Truck current location updated successfully",
        "truck_id": truck_id,
        "current_location": current_location
    }


# =================================
# UPDATE TRUCK STATUS
# =================================

@app.put("/trucks/{truck_id}/status")
def change_truck_status(
    truck_id: int,
    data: TruckStatusInput,
    current_user: dict = Depends(get_current_user)
):

    updated = update_truck_status(
        current_user["user_id"],
        truck_id,
        data.status
    )

    if not updated:
        raise HTTPException(
            status_code=404,
            detail="Truck not found or invalid status"
        )

    return {
        "message": "Truck status updated successfully",
        "truck_id": truck_id,
        "status": data.status
    }

# =================================
# EDIT REGISTERED TRUCK DETAILS
# =================================

@app.put("/trucks/{truck_id}")
def edit_truck(
    truck_id: int,
    data: TruckEditInput,
    current_user: dict = Depends(get_current_user)
):
    updated = update_truck_details(
        current_user["user_id"],
        truck_id,
        data.truck_number,
        data.truck_type,
        data.truck_capacity,
        data.current_location,
        data.available_destination
    )

    if not updated:
        raise HTTPException(
            status_code=404,
            detail="Truck not found or truck number already exists"
        )

    return {
        "message": "Truck details updated successfully",
        "truck_id": truck_id
    }
# =================================
# DELETE TRUCK
# =================================

@app.delete("/trucks/{truck_id}")
def remove_truck(
    truck_id: int,
    current_user: dict = Depends(get_current_user)
):

    deleted = delete_truck(
        current_user["user_id"],
        truck_id
    )

    if not deleted:
        raise HTTPException(
            status_code=404,
            detail="Truck not found"
        )

    return {
        "message": "Truck deleted successfully",
        "truck_id": truck_id
    }

# ==========================================
# DATABASE OWNERSHIP CHECK
# ==========================================

@app.get("/debug/data-ownership")
def check_data_ownership(
    current_user: dict = Depends(get_current_user)
):

    # Import database connection directly
    from database import get_connection

    conn = get_connection()
    cursor = conn.cursor()

    try:

        result = {}

        # 1. CURRENT LOGGED-IN USER
        result["logged_in_user"] = {
            "user_id": current_user["user_id"],
            "username": current_user["username"],
            "company_name": current_user["company_name"]
        }

        # 2. ALL REGISTERED USERS
        cursor.execute("""
            SELECT id, username, company_name
            FROM users
            ORDER BY id
        """)

        users = cursor.fetchall()

        result["registered_users"] = []

        for user in users:
            result["registered_users"].append({
                "user_id": user["id"],
                "username": user["username"],
                "company_name": user["company_name"]
            })

        # 3. EXISTING DATABASE RECORDS
        result["database_records"] = {}

        tables = [
            "available_trucks",
            "transport_enquiries",
            "prediction_history"
        ]

        for table in tables:

            cursor.execute(f"""
                SELECT user_id, COUNT(*) AS total
                FROM {table}
                GROUP BY user_id
                ORDER BY user_id
            """)

            rows = cursor.fetchall()

            result["database_records"][table] = []

            for row in rows:
                result["database_records"][table].append({
                    "user_id": row["user_id"],
                    "total": row["total"]
                })

        return result

    finally:
        conn.close()
# ==========================================
# CHECK REGISTERED USER ACCOUNTS
# ==========================================

@app.get("/debug/registered-users")
def check_registered_users(
    current_user: dict = Depends(get_current_user)
):

    from database import get_connection

    conn = get_connection()
    cursor = conn.cursor()

    try:
        cursor.execute("""
            SELECT id, username, company_name, created_at
            FROM users
            ORDER BY id
        """)

        users = cursor.fetchall()

        return {
            "current_user_id": current_user["user_id"],
            "registered_users": [
                {
                    "user_id": user["id"],
                    "username": user["username"],
                    "company_name": user["company_name"],
                    "created_at": user["created_at"]
                }
                for user in users
            ]
        }

    finally:
        conn.close()  
              # ==========================================
# RESTORE OLD TRUCKS TO SK ROADLINES
# ==========================================

@app.post("/admin/migrate-test-trucks")
def migrate_test_trucks(
    current_user: dict = Depends(get_current_user)
):
    from database import get_connection

    if current_user["user_id"] != 5:
        raise HTTPException(
            status_code=403,
            detail="Login with SK Roadlines account"
        )

    conn = get_connection()

    try:
        cursor = conn.cursor()

        cursor.execute(
            "SELECT username FROM users WHERE id = 1"
        )
        old_user = cursor.fetchone()

        if old_user is None or old_user["username"] != "Truckuser":
            raise HTTPException(
                status_code=400,
                detail="Old testing account not verified"
            )

        cursor.execute("""
            UPDATE available_trucks
            SET user_id = 5
            WHERE user_id = 1
        """)

        migrated = cursor.rowcount
        conn.commit()

        return {
            "message": "Truck restoration successful",
            "migrated_trucks": migrated
        }

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()
# ==========================================
# RESTORE OLD CUSTOMER ENQUIRIES
# ==========================================

@app.post("/admin/migrate-old-enquiries")
def migrate_old_enquiries(
    current_user: dict = Depends(get_current_user)
):
    from database import get_connection

    if current_user["user_id"] != 5:
        raise HTTPException(
            status_code=403,
            detail="Login with SK Roadlines account"
        )

    conn = get_connection()

    try:
        cursor = conn.cursor()

        cursor.execute("""
            SELECT COUNT(*) 
            FROM transport_enquiries
            WHERE user_id IS NULL
        """)

        count = cursor.fetchone()[0]

        # Only migrate when exactly 3 old enquiries are found
        if count != 3:
            return {
                "message": "No changes made. Please check enquiry count.",
                "unassigned_enquiries": count
            }

        cursor.execute("""
            UPDATE transport_enquiries
            SET user_id = 5
            WHERE user_id IS NULL
        """)

        conn.commit()

        return {
            "message": "Enquiries restored successfully",
            "migrated_enquiries": cursor.rowcount
        }

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()        
# ==========================================
# RESTORE OLD PREDICTION HISTORY
# ==========================================

@app.post("/admin/migrate-old-predictions")
def migrate_old_predictions(
    current_user: dict = Depends(get_current_user)
):
    from database import get_connection

    if current_user["user_id"] != 5:
        raise HTTPException(
            status_code=403,
            detail="Login with SK Roadlines account"
        )

    conn = get_connection()

    try:
        cursor = conn.cursor()

        # Verify the old testing account
        cursor.execute(
            "SELECT username FROM users WHERE id = 1"
        )
        old_user = cursor.fetchone()

        if old_user is None or old_user["username"] != "Truckuser":
            raise HTTPException(
                status_code=400,
                detail="Old testing account not verified"
            )

        # Restore the 6 old testing-account records
        cursor.execute("""
            UPDATE prediction_history
            SET user_id = 5
            WHERE user_id = 1
        """)
        old_records = cursor.rowcount

        # Restore the 1 unassigned record
        cursor.execute("""
            UPDATE prediction_history
            SET user_id = 5
            WHERE user_id IS NULL
        """)
        unassigned_records = cursor.rowcount

        conn.commit()

        return {
            "message": "Prediction history restored successfully",
            "old_records": old_records,
            "unassigned_records": unassigned_records,
            "total_restored": old_records + unassigned_records
        }

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()
# ==========================================
# SK ROADLINES BUSINESS ANALYTICS
# ==========================================

UPLOAD_DIR = Path(__file__).resolve().parent / "uploads" / "vehicle_bills"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


# ==========================================
# UPDATE TRUCK MILEAGE
# ==========================================

@app.put("/trucks/{truck_id}/mileage")
def change_truck_mileage(
    truck_id: int,
    data: TruckMileageInput,
    current_user: dict = Depends(get_current_user)
):
    updated = update_truck_mileage(
        current_user["user_id"],
        truck_id,
        data.mileage
    )

    if not updated:
        raise HTTPException(status_code=404, detail="Truck not found")

    return {
        "message": "Truck mileage updated successfully",
        "truck_id": truck_id,
        "mileage": data.mileage,
        "unit": "km/litre"
    }


# ==========================================
# SAVE BUSINESS TRIP
# ==========================================

@app.post("/analytics/trips")
def create_business_trip(
    data: BusinessTripInput,
    current_user: dict = Depends(get_current_user)
):
    trucks = get_trucks(current_user["user_id"])

    truck = next(
        (t for t in trucks if t["id"] == data.truck_id),
        None
    )

    if truck is None:
        raise HTTPException(
            status_code=404,
            detail="Truck not found in your company account"
        )

    mileage = (
        data.mileage
        if data.mileage is not None
        else float(truck.get("mileage") or 7.0)
    )

    trip_id = save_business_trip(
        current_user["user_id"],
        data.truck_id,
        data.pickup_location.strip(),
        data.delivery_location.strip(),
        data.distance_km,
        data.freight_revenue,
        mileage,
        data.diesel_price,
        data.toll_estimate,
        data.actual_toll,
        data.trip_date.isoformat()
    )

    fuel_cost = (data.distance_km / mileage) * data.diesel_price

    return {
        "message": "Business trip saved successfully",
        "trip_id": trip_id,
        "distance_km": data.distance_km,
        "mileage": mileage,
        "diesel_price": data.diesel_price,
        "estimated_fuel_cost": round(fuel_cost, 2),
        "toll_estimate": data.toll_estimate,
        "actual_toll": data.actual_toll,
        "freight_revenue": data.freight_revenue,
        "currency": "INR"
    }


# ==========================================
# VIEW BUSINESS TRIPS
# ==========================================

@app.get("/analytics/trips")
def view_business_trips(
    current_user: dict = Depends(get_current_user)
):
    return get_business_trips(current_user["user_id"])


# ==========================================
# UPLOAD REPAIR / SERVICE BILLS
# JPG, JPEG, PNG, PDF
# ==========================================

@app.post("/analytics/expenses")
async def create_vehicle_expense(
    truck_id: int = Form(...),
    expense_type: str = Form(...),
    bill_date: date = Form(...),
    amount: float = Form(...),
    description: str = Form(""),
    file: UploadFile | None = File(default=None),
    current_user: dict = Depends(get_current_user)
):
    if amount < 0:
        raise HTTPException(
            status_code=422,
            detail="Expense amount cannot be negative"
        )

    trucks = get_trucks(current_user["user_id"])

    truck = next(
        (t for t in trucks if t["id"] == truck_id),
        None
    )

    if truck is None:
        raise HTTPException(
            status_code=404,
            detail="Truck not found in your company account"
        )

    saved_path = None
    original_filename = None

    if file is not None and file.filename:
        extension = Path(file.filename).suffix.lower()

        allowed_extensions = {".jpg", ".jpeg", ".png", ".pdf"}

        if extension not in allowed_extensions:
            raise HTTPException(
                status_code=400,
                detail="Only JPG, JPEG, PNG and PDF bills are allowed"
            )

        content = await file.read()

        if len(content) > 5 * 1024 * 1024:
            raise HTTPException(
                status_code=400,
                detail="Bill file must be smaller than 5 MB"
            )

        if not content:
            raise HTTPException(
                status_code=400,
                detail="Uploaded bill is empty"
            )

        valid_file = (
            (extension == ".pdf" and content.startswith(b"%PDF-"))
            or (
                extension in {".jpg", ".jpeg"}
                and content.startswith(b"\xff\xd8\xff")
            )
            or (
                extension == ".png"
                and content.startswith(b"\x89PNG\r\n\x1a\n")
            )
        )

        if not valid_file:
            raise HTTPException(
                status_code=400,
                detail="Uploaded file does not match its file type"
            )

        company_dir = UPLOAD_DIR / str(current_user["user_id"])
        company_dir.mkdir(parents=True, exist_ok=True)

        safe_filename = f"{uuid.uuid4().hex}{extension}"
        destination = company_dir / safe_filename
        destination.write_bytes(content)

        saved_path = str(destination)
        original_filename = Path(file.filename).name

    try:
        expense_id = save_vehicle_expense(
            current_user["user_id"],
            truck_id,
            expense_type.strip(),
            bill_date.isoformat(),
            amount,
            description.strip(),
            saved_path,
            original_filename
        )
    except Exception:
        if saved_path:
            Path(saved_path).unlink(missing_ok=True)
        raise

    return {
        "message": "Vehicle expense saved successfully",
        "expense_id": expense_id,
        "truck_number": truck["truck_number"],
        "expense_type": expense_type,
        "amount": amount,
        "bill_filename": original_filename
    }


# ==========================================
# VIEW VEHICLE EXPENSES
# ==========================================

@app.get("/analytics/expenses")
def view_vehicle_expenses(
    current_user: dict = Depends(get_current_user)
):
    return get_vehicle_expenses(current_user["user_id"])


# ==========================================
# DELETE VEHICLE EXPENSE
# ==========================================

@app.delete("/analytics/expenses/{expense_id}")
def remove_vehicle_expense(
    expense_id: int,
    current_user: dict = Depends(get_current_user)
):
    deleted = delete_vehicle_expense(
        current_user["user_id"],
        expense_id
    )

    if not deleted:
        raise HTTPException(
            status_code=404,
            detail="Vehicle expense not found"
        )

    return {
        "message": "Vehicle expense deleted successfully",
        "expense_id": expense_id
    }  
# ==========================================
# BACKWARD-COMPATIBLE BUSINESS ANALYTICS URLS
# ==========================================

# Business trips
@app.get("/business-trips")
def view_business_trips_compat(
    current_user: dict = Depends(get_current_user)
):
    return get_business_trips(current_user["user_id"])


# Vehicle expenses
@app.get("/vehicle-expenses")
def view_vehicle_expenses_compat(
    current_user: dict = Depends(get_current_user)
):
    return get_vehicle_expenses(current_user["user_id"])


# Save business trip using the alternate URL
@app.post("/business-trips")
def create_business_trip_compat(
    data: BusinessTripInput,
    current_user: dict = Depends(get_current_user)
):
    trucks = get_trucks(current_user["user_id"])

    truck = next(
        (t for t in trucks if t["id"] == data.truck_id),
        None
    )

    if truck is None:
        raise HTTPException(
            status_code=404,
            detail="Truck not found in your company account"
        )

    mileage = (
        data.mileage
        if data.mileage is not None
        else float(truck.get("mileage") or 7.0)
    )

    trip_id = save_business_trip(
        current_user["user_id"],
        data.truck_id,
        data.pickup_location.strip(),
        data.delivery_location.strip(),
        data.distance_km,
        data.freight_revenue,
        mileage,
        data.diesel_price,
        data.toll_estimate,
        data.actual_toll,
        data.trip_date.isoformat()
    )

    fuel_cost = (data.distance_km / mileage) * data.diesel_price

    return {
        "message": "Business trip saved successfully",
        "trip_id": trip_id,
        "distance_km": data.distance_km,
        "mileage": mileage,
        "diesel_price": data.diesel_price,
        "estimated_fuel_cost": round(fuel_cost, 2),
        "toll_estimate": data.toll_estimate,
        "actual_toll": data.actual_toll,
        "freight_revenue": data.freight_revenue,
        "currency": "INR"
    }              
# ==========================================
# SK ROADLINES DRIVER MANAGEMENT
# ==========================================

def create_driver_table():
    conn = get_connection()

    try:
        cursor = conn.cursor()

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS company_drivers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                driver_name TEXT NOT NULL,
                mobile_number TEXT NOT NULL,
                licence_number TEXT NOT NULL,
                licence_expiry TEXT NOT NULL,
                address TEXT DEFAULT '',
                emergency_contact TEXT,
                truck_id INTEGER,
                status TEXT DEFAULT 'Available',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(user_id, licence_number)
            )
        """)

        # Safely add new columns to an existing driver table
        cursor.execute("PRAGMA table_info(company_drivers)")
        existing_columns = [
            row["name"] for row in cursor.fetchall()
        ]

        if "address" not in existing_columns:
            cursor.execute("""
                ALTER TABLE company_drivers
                ADD COLUMN address TEXT DEFAULT ''
            """)

        if "emergency_contact" not in existing_columns:
            cursor.execute("""
                ALTER TABLE company_drivers
                ADD COLUMN emergency_contact TEXT
            """)

        if "status" not in existing_columns:
            cursor.execute("""
                ALTER TABLE company_drivers
                ADD COLUMN status TEXT DEFAULT 'Available'
            """)

        conn.commit()

    finally:
        conn.close()


def validate_driver_truck(user_id, truck_id):
    if truck_id is None:
        return

    trucks = get_trucks(user_id)

    truck = next(
        (t for t in trucks if t["id"] == truck_id),
        None
    )

    if truck is None:
        raise HTTPException(
            status_code=404,
            detail="Selected truck not found in your company"
        )


# ==========================================
# REGISTER DRIVER
# ==========================================

@app.post("/drivers")
def register_driver(
    data: DriverInput,
    current_user: dict = Depends(get_current_user)
):
    create_driver_table()

    user_id = current_user["user_id"]

    validate_driver_truck(user_id, data.truck_id)

    conn = get_connection()

    try:
        cursor = conn.cursor()

        cursor.execute("""
            INSERT INTO company_drivers (
                user_id,
                driver_name,
                mobile_number,
                licence_number,
                licence_expiry,
                address,
                emergency_contact,
                truck_id,
                status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            user_id,
            data.driver_name.strip(),
            data.mobile_number,
            data.licence_number.strip().upper(),
            data.licence_expiry.isoformat(),
            data.address.strip(),
            data.emergency_contact,
            data.truck_id,
            data.status
        ))

        driver_id = cursor.lastrowid
        conn.commit()

        return {
            "message": "Driver registered successfully",
            "driver_id": driver_id
        }

    except Exception as exc:
        conn.rollback()

        if "UNIQUE constraint failed" in str(exc):
            raise HTTPException(
                status_code=409,
                detail="This licence number is already registered"
            )

        raise HTTPException(
            status_code=500,
            detail=f"Driver registration failed: {str(exc)}"
        )

    finally:
        conn.close()


# ==========================================
# VIEW COMPANY DRIVERS
# ==========================================

@app.get("/drivers")
def view_drivers(
    current_user: dict = Depends(get_current_user)
):
    create_driver_table()

    conn = get_connection()

    try:
        cursor = conn.cursor()

        cursor.execute("""
            SELECT
                d.id,
                d.driver_name,
                d.mobile_number,
                d.licence_number,
                d.licence_expiry,
                d.address,
                d.emergency_contact,
                d.truck_id,
                d.status,
                d.created_at,
                t.truck_number
            FROM company_drivers d
            LEFT JOIN available_trucks t
                ON d.truck_id = t.id
                AND t.user_id = d.user_id
            WHERE d.user_id = ?
            ORDER BY d.id DESC
        """, (current_user["user_id"],))

        return [dict(row) for row in cursor.fetchall()]

    finally:
        conn.close()


# ==========================================
# UPDATE DRIVER DETAILS
# ==========================================

@app.put("/drivers/{driver_id}")
def edit_driver(
    driver_id: int,
    data: DriverInput,
    current_user: dict = Depends(get_current_user)
):
    create_driver_table()

    user_id = current_user["user_id"]

    validate_driver_truck(user_id, data.truck_id)

    conn = get_connection()

    try:
        cursor = conn.cursor()

        cursor.execute("""
            UPDATE company_drivers
            SET
                driver_name = ?,
                mobile_number = ?,
                licence_number = ?,
                licence_expiry = ?,
                address = ?,
                emergency_contact = ?,
                truck_id = ?,
                status = ?
            WHERE id = ? AND user_id = ?
        """, (
            data.driver_name.strip(),
            data.mobile_number,
            data.licence_number.strip().upper(),
            data.licence_expiry.isoformat(),
            data.address.strip(),
            data.emergency_contact,
            data.truck_id,
            data.status,
            driver_id,
            user_id
        ))

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Driver not found"
            )

        conn.commit()

        return {
            "message": "Driver details updated successfully",
            "driver_id": driver_id
        }

    except HTTPException:
        conn.rollback()
        raise

    except Exception as exc:
        conn.rollback()

        if "UNIQUE constraint failed" in str(exc):
            raise HTTPException(
                status_code=409,
                detail="This licence number is already registered"
            )

        raise HTTPException(
            status_code=500,
            detail=f"Driver update failed: {str(exc)}"
        )

    finally:
        conn.close()


# ==========================================
# DELETE DRIVER
# ==========================================

@app.delete("/drivers/{driver_id}")
def remove_driver(
    driver_id: int,
    current_user: dict = Depends(get_current_user)
):
    create_driver_table()

    conn = get_connection()

    try:
        cursor = conn.cursor()

        cursor.execute("""
            DELETE FROM company_drivers
            WHERE id = ? AND user_id = ?
        """, (
            driver_id,
            current_user["user_id"]
        ))

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Driver not found"
            )

        conn.commit()

        return {
            "message": "Driver deleted successfully",
            "driver_id": driver_id
        }

    except HTTPException:
        conn.rollback()
        raise

    finally:
        conn.close()
# ==========================================
# REGISTER DRIVER
# ==========================================

@app.post("/drivers")
def register_driver(
    data: DriverInput,
    current_user: dict = Depends(get_current_user)
):
    create_driver_table()

    user_id = current_user["user_id"]

    validate_driver_truck(user_id, data.truck_id)

    conn = get_connection()

    try:
        cursor = conn.cursor()

        cursor.execute("""
            INSERT INTO company_drivers (
                user_id,
                driver_name,
                mobile_number,
                licence_number,
                licence_expiry,
                truck_id
            )
            VALUES (?, ?, ?, ?, ?, ?)
        """, (
            user_id,
            data.driver_name.strip(),
            data.mobile_number,
            data.licence_number.strip().upper(),
            data.licence_expiry.isoformat(),
            data.truck_id
        ))

        driver_id = cursor.lastrowid
        conn.commit()

        return {
            "message": "Driver registered successfully",
            "driver_id": driver_id
        }

    except Exception as exc:
        conn.rollback()

        if "UNIQUE constraint failed" in str(exc):
            raise HTTPException(
                status_code=409,
                detail="This licence number is already registered"
            )

        raise HTTPException(
            status_code=500,
            detail=f"Driver registration failed: {str(exc)}"
        )

    finally:
        conn.close()


# ==========================================
# VIEW COMPANY DRIVERS
# ==========================================

@app.get("/drivers")
def view_drivers(
    current_user: dict = Depends(get_current_user)
):
    create_driver_table()

    conn = get_connection()

    try:
        cursor = conn.cursor()

        cursor.execute("""
            SELECT
                d.id,
                d.driver_name,
                d.mobile_number,
                d.licence_number,
                d.licence_expiry,
                d.truck_id,
                d.created_at,
                t.truck_number
            FROM company_drivers d
            LEFT JOIN available_trucks t
                ON d.truck_id = t.id
                AND t.user_id = d.user_id
            WHERE d.user_id = ?
            ORDER BY d.id DESC
        """, (current_user["user_id"],))

        records = cursor.fetchall()

        return [dict(row) for row in records]

    finally:
        conn.close()


# ==========================================
# UPDATE DRIVER DETAILS
# ==========================================

@app.put("/drivers/{driver_id}")
def edit_driver(
    driver_id: int,
    data: DriverInput,
    current_user: dict = Depends(get_current_user)
):
    create_driver_table()

    user_id = current_user["user_id"]

    validate_driver_truck(user_id, data.truck_id)

    conn = get_connection()

    try:
        cursor = conn.cursor()

        cursor.execute("""
            UPDATE company_drivers
            SET
                driver_name = ?,
                mobile_number = ?,
                licence_number = ?,
                licence_expiry = ?,
                truck_id = ?
            WHERE id = ? AND user_id = ?
        """, (
            data.driver_name.strip(),
            data.mobile_number,
            data.licence_number.strip().upper(),
            data.licence_expiry.isoformat(),
            data.truck_id,
            driver_id,
            user_id
        ))

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Driver not found"
            )

        conn.commit()

        return {
            "message": "Driver details updated successfully",
            "driver_id": driver_id
        }

    except HTTPException:
        conn.rollback()
        raise

    except Exception as exc:
        conn.rollback()

        if "UNIQUE constraint failed" in str(exc):
            raise HTTPException(
                status_code=409,
                detail="This licence number is already registered"
            )

        raise HTTPException(
            status_code=500,
            detail=f"Driver update failed: {str(exc)}"
        )

    finally:
        conn.close()


# ==========================================
# DELETE DRIVER
# ==========================================

@app.delete("/drivers/{driver_id}")
def remove_driver(
    driver_id: int,
    current_user: dict = Depends(get_current_user)
):
    create_driver_table()

    conn = get_connection()

    try:
        cursor = conn.cursor()

        cursor.execute("""
            DELETE FROM company_drivers
            WHERE id = ? AND user_id = ?
        """, (
            driver_id,
            current_user["user_id"]
        ))

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Driver not found"
            )

        conn.commit()

        return {
            "message": "Driver deleted successfully",
            "driver_id": driver_id
        }

    finally:
        conn.close()