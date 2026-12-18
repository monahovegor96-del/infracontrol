
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.auth import EsiaLoginRequest, AuthResponse
from app.services.esia import login_with_esia


router = APIRouter(
    prefix="/api/auth",
    tags=["Авторизация"]
)


@router.post("/esia/mock", response_model=AuthResponse)
def esia_mock_login(
    data: EsiaLoginRequest,
    db: Session = Depends(get_db)
):
    try:
        result = login_with_esia(
            db=db,
            esia_id=data.esia_id,
            full_name=data.full_name,
            email=data.email, region=data.region
        )

        return result

    except HTTPException:
        raise
    except Exception as error:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка авторизации: {str(error)}"
        )
