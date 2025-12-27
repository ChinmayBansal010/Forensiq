from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class Job(BaseModel):
    job_id: str
    status: str
    created_at: datetime
    updated_at: datetime
    error: Optional[str] = None
