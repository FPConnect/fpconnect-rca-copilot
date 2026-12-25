"""Pending e-mail confirmation codes for account registration."""

from sqlalchemy import Column, DateTime, Integer, String

from app.core.base import Base


class EmailVerificationCode(Base):
    """One pending code per address. Neither the address nor the code is stored in clear."""

    __tablename__ = "email_verification_codes"

    email_hash = Column(String(64), primary_key=True)
    code_hash = Column(String(64), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False, index=True)
    attempts = Column(Integer, default=0, server_default="0", nullable=False)
