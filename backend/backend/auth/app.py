from flask import Flask, request, jsonify
from flask_cors import CORS
import mysql.connector
import bcrypt
import jwt
import datetime

# Initialize Flask app
app = Flask(__name__)
CORS(app)

# ✅ Secret key for JWT signing (change in production!)
SECRET_KEY = "b@@zig@RkEthAyHaIn" 

# ✅ MySQL connection configuration
db_config = {
    "host": "127.0.0.1",
    "user": "admin",
    "password": "admin123",
    "database": "aml_system"
}


@app.route("/login", methods=["POST"])
def login():
    try:
        data = request.get_json()
        email = data.get("email")
        password = data.get("password")

        # Validate input
        if not email or not password:
            return jsonify({"success": False, "message": "Missing credentials"}), 400

        # Connect to database
        conn = mysql.connector.connect(**db_config)
        cur = conn.cursor(dictionary=True)

        cur.execute("SELECT * FROM users WHERE email = %s", (email,))
        user = cur.fetchone()
        cur.close()
        conn.close()

        if not user:
            return jsonify({"success": False, "message": "User not found"}), 401

        # ✅ Note: using 'password_hash' (not 'password') column name
        if not bcrypt.checkpw(password.encode("utf-8"), user["password_hash"].encode("utf-8")):
            return jsonify({"success": False, "message": "Invalid password"}), 401

        # ✅ Generate JWT token
        token = jwt.encode(
            {
                "email": user["email"],
                "role": user["role"],
                "exp": datetime.datetime.utcnow() + datetime.timedelta(hours=1)
            },
            SECRET_KEY,
            algorithm="HS256"
        )

        return jsonify({
            "success": True,
            "message": "Login successful",
            "token": token,
            "role": user["role"]
        }), 200

    except Exception as e:
        print("[ERROR]", e)
        return jsonify({"success": False, "message": "Server error"}), 500


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5005, debug=True)
