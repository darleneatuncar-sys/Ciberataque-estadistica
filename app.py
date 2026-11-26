import os
from datetime import datetime

import mysql.connector
from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request
from mysql.connector import Error

load_dotenv()

app = Flask(__name__)


def database_connection():
    """Create a short-lived MySQL connection from environment variables."""
    return mysql.connector.connect(
        host=os.getenv("MYSQL_HOST", "localhost"),
        port=int(os.getenv("MYSQL_PORT", "3306")),
        user=os.getenv("MYSQL_USER", "root"),
        password=os.getenv("MYSQL_PASSWORD", ""),
        database=os.getenv("MYSQL_DATABASE", "bayesguard"),
        connection_timeout=5,
    )


def calculate_bayes(prior, likelihood_suspicious, likelihood_legitimate):
    """Return P(S|E) and P(E), using values expressed from 0 to 100."""
    p_s = prior / 100
    p_e_given_s = likelihood_suspicious / 100
    p_e_given_not_s = likelihood_legitimate / 100
    p_e = (p_e_given_s * p_s) + (p_e_given_not_s * (1 - p_s))
    if p_e <= 0:
        raise ValueError("La probabilidad total de la evidencia debe ser mayor que cero.")
    posterior = (p_e_given_s * p_s) / p_e
    return posterior * 100, p_e * 100


def risk_level(result):
    if result < 20:
        return "Bajo"
    if result < 50:
        return "Moderado"
    return "Alto"


def parse_analysis(payload):
    case_name = str(payload.get("case_name", "Caso personalizado")).strip()[:100]
    evidence = str(payload.get("evidence", "")).strip()[:500]
    if not evidence:
        raise ValueError("La evidencia es obligatoria.")
    try:
        prior = float(payload.get("prior"))
        likelihood_suspicious = float(payload.get("likelihood_suspicious"))
        likelihood_legitimate = float(payload.get("likelihood_legitimate"))
    except (TypeError, ValueError):
        raise ValueError("Los tres valores deben ser porcentajes numéricos.")
    for value in (prior, likelihood_suspicious, likelihood_legitimate):
        if not 0 <= value <= 100:
            raise ValueError("Todos los porcentajes deben estar entre 0 y 100.")
    result, total_evidence = calculate_bayes(prior, likelihood_suspicious, likelihood_legitimate)
    return {
        "case_name": case_name or "Caso personalizado",
        "evidence": evidence,
        "prior": prior,
        "likelihood_suspicious": likelihood_suspicious,
        "likelihood_legitimate": likelihood_legitimate,
        "result": result,
        "total_evidence": total_evidence,
        "risk": risk_level(result),
    }


def fetch_history():
    connection = database_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute(
            """SELECT id, created_at, case_name, evidence, prior, likelihood_suspicious,
                      likelihood_legitimate, result, risk_level
               FROM analyses ORDER BY created_at DESC, id DESC LIMIT 10"""
        )
        rows = cursor.fetchall()
        for row in rows:
            row["created_at"] = row["created_at"].strftime("%d/%m/%Y %H:%M")
            for key in ("prior", "likelihood_suspicious", "likelihood_legitimate", "result"):
                row[key] = float(row[key])
        return rows
    finally:
        cursor.close()
        connection.close()


@app.get("/")
def index():
    return render_template("index.html")


@app.post("/api/analyze")
def analyze():
    payload = request.get_json(silent=True) or request.form
    try:
        analysis = parse_analysis(payload)
    except ValueError as error:
        return jsonify({"ok": False, "message": str(error)}), 400

    try:
        connection = database_connection()
        cursor = connection.cursor()
        cursor.execute(
            """INSERT INTO analyses
            (created_at, case_name, evidence, prior, likelihood_suspicious,
             likelihood_legitimate, result, risk_level)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
            (
                datetime.now(), analysis["case_name"], analysis["evidence"], analysis["prior"],
                analysis["likelihood_suspicious"], analysis["likelihood_legitimate"],
                analysis["result"], analysis["risk"],
            ),
        )
        connection.commit()
        cursor.close()
        connection.close()
        history = fetch_history()
    except Error as error:
        app.logger.warning("MySQL no disponible: %s", error)
        return jsonify({
            "ok": False,
            "message": "El cálculo es válido, pero no se pudo guardar: MySQL no está disponible. Verifica la conexión y ejecuta schema.sql.",
            "analysis": analysis,
        }), 503
    return jsonify({"ok": True, "analysis": analysis, "history": history})


@app.get("/api/history")
def history():
    try:
        return jsonify({"ok": True, "history": fetch_history()})
    except Error as error:
        app.logger.warning("MySQL no disponible: %s", error)
        return jsonify({"ok": False, "message": "No se pudo cargar el historial: MySQL no está disponible."}), 503


if __name__ == "__main__":
    app.run(debug=True)
