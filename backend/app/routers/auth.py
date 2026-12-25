from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Owner
from app.schemas import LoginRequest, TokenResponse
from app.security import create_access_token, get_current_owner, verify_password

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/login", response_model=TokenResponse)
def owner_login(payload: LoginRequest, db: Session = Depends(get_db)):
    owner = db.query(Owner).filter(Owner.email == payload.email, Owner.is_active == True).first()
    if not owner or not verify_password(payload.password, owner.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    token = create_access_token(subject=owner.email, role=owner.role)
    return TokenResponse(
        access_token=token,
        owner_name=owner.name,
        owner_email=owner.email,
    )


@router.get("/me")
def owner_me(current_owner: Owner = Depends(get_current_owner)):
    return {
        "id": current_owner.id,
        "name": current_owner.name,
        "email": current_owner.email,
        "role": current_owner.role,
    }
