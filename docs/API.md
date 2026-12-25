# API Reference

Base URL: `http://localhost:8000`

## Authentication

### Register (development only)

Outside development this endpoint returns `403`; use the e-mail code flow below.

```
POST /auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "StrongPass123!",
  "full_name": "John Doe",
  "phone_number": "+55 47 99678-9861"
}

Response 201:
{
  "id": 1,
  "email": "user@example.com",
  "full_name": "John Doe",
  "phone_number": "+55 47 99678-9861",
  "role": "user",
  "access_level": 2
}
```


### Send registration code by e-mail
```
POST /auth/verification-code
Content-Type: application/json

{
  "email": "user@example.com",
  "language": "pt-BR"
}

Response 200:
{
  "status": "sent",
  "to": "u***@example.com",
  "provider": "smtp",
  "expires_in_seconds": 600,
  "verification_code": null
}
```

The six-digit code is valid for 10 minutes, works once and is blocked after five wrong attempts. The database keeps only keyed hashes. In development without SMTP settings the code is returned in the response (`"status": "generated"`). In any other deployment without SMTP settings the endpoint returns `503 Service Unavailable`.

### Register with the code
```
POST /auth/register/verify
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "StrongPass123!",
  "full_name": "John Doe",
  "verification_code": "123456"
}

Response 201: UserObject
```

For the address in `MASTER_EMAIL`, this creates the master account or, if the address already has an account, sets its new password, makes it the master and ends its earlier sessions.

### Login
```
POST /auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "StrongPass123!"
}

Response 200:
{
  "access_token": "eyJ...",
  "refresh_token": "eyJ...",
  "token_type": "bearer"
}
```

## Clients

Every record belongs to one client, and each account sees only its own client's
records. An account without a client gets `403 Account is not linked to a client`.
The master account picks the client with the `X-Organization-Id` header; any other
account that sends another client's number gets `403`.

| Endpoint | Minimum level | Purpose |
| --- | --- | --- |
| `GET /organizations`, `POST /organizations` | master | List and register clients |
| `GET /machines/` | visitor | Equipment of the client |
| `POST /machines/`, `PATCH /machines/{id}`, `DELETE /machines/{id}` | manager | Manage equipment; `409` when it has history |
| `GET /maintenance` | visitor | Maintenance schedule |
| `POST /maintenance`, `PATCH /maintenance/{id}` | user | Schedule and change status |
| `GET /overview?days=30` | visitor | Figures calculated from the records |
| `GET /overview/alerts` | visitor | What needs attention now |
| `GET /overview/history` | visitor | Audit trail, with `kind`, `search`, `skip`, `limit` |

---

## Tickets

All ticket endpoints require `Authorization: Bearer <token>` header.

### List Tickets
```
GET /tickets?skip=0&limit=10

Response 200: [ TicketObject, ... ]
```

### Get Ticket
```
GET /tickets/{id}

Response 200: TicketObject
```

### Create Ticket
```
POST /tickets
Content-Type: application/json

{
  "title": "Device XYZ offline",
  "description": "Device has been offline since 08:00",
  "priority": "high",
  "device_id": "DEV-001",
  "location": "Ward B"
}

Response 201: TicketObject
```

### Update Ticket
```
PATCH /tickets/{id}
Content-Type: application/json

{
  "status": "in_progress",
  "assignee_id": 2
}

Response 200: TicketObject
```

### Delete Ticket
```
DELETE /tickets/{id}

Response 204
```

### Analyze Ticket (RCA)
```
POST /tickets/{id}/analyze
Content-Type: application/json

{
  "context": "Device was restarted twice before going offline"
}

Response 200:
{
  "ticket_id": 1,
  "suggestions": [
    {
      "cause": "Power supply failure",
      "confidence": 0.87,
      "resolution": "Replace PSU or check power cable",
      "similar_incidents": ["TKT-023", "TKT-045"]
    }
  ]
}
```

## Health

```
GET /health

Response 200: { "status": "ok" }
```


## Notifications

Notification endpoints require `Authorization: Bearer <token>` header.

### Send SMS test notification
```
POST /notifications/sms
Content-Type: application/json

{
  "message": "OPSPECTA: SMS ativado para alertas operacionais."
}

Response 200 (development preview only):
{
  "status": "preview",
  "to": "+55 47 99678-9861",
  "provider": "development-mock",
  "delivered": false
}
```

The development mock validates the authenticated user's `phone_number` but does not send an SMS. In deployments without a configured SMS provider, this endpoint returns `503 Service Unavailable`.
