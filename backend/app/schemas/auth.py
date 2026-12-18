
from pydantic import BaseModel, Field, EmailStr


class EsiaLoginRequest(BaseModel):
    region: str | None = None
    esia_id: str = Field(min_length=1, max_length=100)
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr


class UserResponse(BaseModel):
    id: int
    full_name: str
    email: str
    role: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse
