import os
import re
import time
from functools import wraps
from flask import jsonify, request
import jwt

_user_requests = {}

def _token_from_request():
    auth = request.headers.get("Authorization", "")
    if auth.lower().startswith("bearer "):
        return auth[7:].strip()
    return ""

def require_jwt(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        secret = os.getenv("JWT_SECRET", "")
        if len(secret) < 32:
            return jsonify(error={"message": "El servicio de autenticación aún no está configurado."}), 503
        token = _token_from_request()
        if not token or len(token) > 4096:
            return jsonify(error={"message": "Inicia sesión para continuar."}), 401
        try:
            claims = jwt.decode(token, secret, algorithms=["HS256"], options={"require": ["exp", "iat", "sub"]})
            if (not isinstance(claims.get("sub"), str)
                    or not re.fullmatch(r"[a-fA-F0-9]{24}", claims["sub"])
                    or "aud" in claims or "scope" in claims):
                raise jwt.InvalidTokenError("invalid subject")
        except jwt.ExpiredSignatureError:
            return jsonify(error={"message": "Tu sesión venció. Inicia sesión nuevamente."}), 401
        except jwt.InvalidTokenError:
            return jsonify(error={"message": "La sesión no es válida. Inicia sesión nuevamente."}), 401
        request.user = {"id": claims["sub"], "email": claims.get("email")}
        now = time.time()
        started, count = _user_requests.get(claims["sub"], (now, 0))
        if now - started >= 60:
            started, count = now, 0
        if count >= 20:
            response = jsonify(error={"message": "Se recibieron demasiadas solicitudes. Espera un momento e inténtalo de nuevo."})
            response.headers["Retry-After"] = str(max(1, int(60 - (now - started))))
            return response, 429
        _user_requests[claims["sub"]] = (started, count + 1)
        if len(_user_requests) > 10000:
            for subject, (window_started, _) in list(_user_requests.items()):
                if now - window_started >= 60:
                    _user_requests.pop(subject, None)
        return view(*args, **kwargs)
    return wrapped
