"""
Clerk authentication middleware for Django.
Verifies JWT tokens from Clerk and attaches user info to requests.
"""
import json
import jwt
import requests
from functools import lru_cache
from django.conf import settings


@lru_cache(maxsize=1)
def get_clerk_jwks():
    """Fetch and cache Clerk's JWKS for JWT verification."""
    try:
        response = requests.get(
            'https://api.clerk.com/v1/jwks',
            headers={'Authorization': f'Bearer {settings.CLERK_SECRET_KEY}'},
            timeout=10
        )
        response.raise_for_status()
        return response.json()
    except Exception:
        return None


def get_clerk_public_key(token):
    """Get the public key from Clerk's JWKS that matches the token's kid."""
    jwks = get_clerk_jwks()
    if not jwks:
        return None

    try:
        unverified_header = jwt.get_unverified_header(token)
        kid = unverified_header.get('kid')

        for key in jwks.get('keys', []):
            if key.get('kid') == kid:
                return jwt.algorithms.RSAAlgorithm.from_jwk(json.dumps(key))
    except Exception:
        pass
    return None


def verify_clerk_token(token):
    """Verify a Clerk JWT token and return the payload."""
    if not token:
        return None

    public_key = get_clerk_public_key(token)
    if not public_key:
        return None

    try:
        payload = jwt.decode(
            token,
            public_key,
            algorithms=['RS256'],
            options={'verify_aud': False}
        )
        return payload
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None


class ClerkAuthMiddleware:
    """
    Middleware to authenticate requests using Clerk JWT tokens.
    Extracts token from Authorization header or __session cookie.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        request.clerk_user_id = None
        request.clerk_user = None

        token = self._extract_token(request)
        if token:
            payload = verify_clerk_token(token)
            if payload:
                request.clerk_user_id = payload.get('sub')
                request.clerk_user = payload

        response = self.get_response(request)
        return response

    def _extract_token(self, request):
        """Extract JWT token from Authorization header or cookie."""
        auth_header = request.META.get('HTTP_AUTHORIZATION', '')
        if auth_header.startswith('Bearer '):
            return auth_header[7:]

        return request.COOKIES.get('__session')
