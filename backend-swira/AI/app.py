"""Flask entry point for the Swira AI service."""
import os
import time
from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from werkzeug.exceptions import HTTPException

from modelosAI.routes import modelos_ai
from sistemaExperto.routes import sistema_experto
from sistemaExperto.security import require_jwt

load_dotenv()


def create_app():
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = 32 * 1024
    app.config["JSON_AS_ASCII"] = False

    origins = [item.strip() for item in os.getenv(
        "AI_ALLOWED_ORIGINS", os.getenv("FRONTEND_URL", "http://localhost:5173")
    ).split(",") if item.strip()]
    if not origins or "*" in origins:
        raise RuntimeError("AI_ALLOWED_ORIGINS debe contener orígenes concretos; no se permite '*'.")
    CORS(app, resources={r"/api/*": {"origins": origins}}, supports_credentials=False,
         allow_headers=["Content-Type", "Authorization"], methods=["GET", "POST", "OPTIONS"])
    app.register_blueprint(modelos_ai, url_prefix="/api/modelosAI")
    app.register_blueprint(sistema_experto, url_prefix="/api/sistemaExperto")

    # Lightweight per-process protection for the CPU-heavy model endpoints.
    # Use a shared store (for example Redis) when running multiple instances.
    request_windows = {}

    @app.before_request
    def limit_model_requests():
        if request.path == "/health" or request.method == "OPTIONS":
            return None
        now = time.time()
        client = request.remote_addr or "unknown"
        window_start, count = request_windows.get(client, (now, 0))
        if now - window_start >= 60:
            window_start, count = now, 0
        if count >= 120:
            response = jsonify(error={"message": "Se recibieron demasiadas solicitudes. Espera un momento e inténtalo de nuevo."})
            response.headers["Retry-After"] = str(max(1, int(60 - (now - window_start))))
            return response, 429
        request_windows[client] = (window_start, count + 1)
        if len(request_windows) > 10000:
            for address, (started, _) in list(request_windows.items()):
                if now - started >= 60:
                    request_windows.pop(address, None)
        return None

    @app.get("/health")
    def health():
        response = jsonify({"status": "ok", "service": "swira-ai"})
        response.headers["X-Health-Status"] = "healthy"
        response.headers["Cache-Control"] = "no-store"
        return response, 200

    @app.after_request
    def security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        response.headers.setdefault("Cross-Origin-Resource-Policy", "same-site")
        response.headers.setdefault("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
        if os.getenv("NODE_ENV", "").lower() == "production" or os.getenv("RENDER") == "true":
            response.headers.setdefault("Strict-Transport-Security", "max-age=15552000; includeSubDomains")
        response.headers.setdefault("Cache-Control", "no-store")
        return response

    @app.errorhandler(HTTPException)
    def handle_http_error(error):
        messages = {400: "Revisa la información enviada.", 401: "Inicia sesión para continuar.",
                    404: "No encontramos esa dirección.", 413: "La solicitud es demasiado grande.",
                    415: "Envía la información en formato JSON."}
        return jsonify({"error": {"message": messages.get(error.code, "No se pudo completar la solicitud.")}}), error.code

    @app.errorhandler(Exception)
    def handle_unexpected_error(_error):
        app.logger.exception("Unhandled AI service error")
        return jsonify({"error": {"message": "No pudimos procesar la solicitud. Inténtalo más tarde."}}), 500

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "5000")), debug=False)
