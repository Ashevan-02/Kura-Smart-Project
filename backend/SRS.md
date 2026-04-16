# KuraSmart Backend - Software Requirements Specification (SRS)
# Sections 12–18: Missing Requirements

---

## 12. Error Handling Requirements

### 12.1 Standard Error Response Format
All API errors must return a consistent JSON structure:
```json
{
  "error": "Human-readable message",
  "code": "MACHINE_READABLE_CODE",
  "details": ["optional array of field-level errors"],
  "timestamp": "2025-01-01T00:00:00.000Z"
}
```

### 12.2 HTTP Status Code Mapping

| Status Code | When to Use |
|-------------|-------------|
| 200 | Success |
| 201 | Resource created |
| 400 | Bad request / malformed input |
| 401 | Missing or invalid JWT token |
| 403 | Authenticated but not authorized |
| 404 | Resource not found |
| 409 | Conflict (e.g. duplicate email) |
| 422 | Validation failed |
| 423 | Account locked |
| 429 | Rate limit exceeded |
| 500 | Internal server error |
| 503 | Service unavailable (DB/AI down) |

### 12.3 Application Error Codes

| Code | Description |
|------|-------------|
| `AUTH_INVALID_CREDENTIALS` | Wrong email or password |
| `AUTH_ACCOUNT_LOCKED` | Too many failed login attempts |
| `AUTH_EMAIL_NOT_VERIFIED` | OTP not yet confirmed |
| `AUTH_TOKEN_EXPIRED` | JWT has expired |
| `AUTH_TOKEN_INVALID` | JWT signature invalid |
| `OTP_INVALID` | OTP code wrong or expired |
| `CHILD_NOT_FOUND` | Child does not exist or belongs to another parent |
| `MEASUREMENT_NOT_FOUND` | Measurement not found |
| `RECOMMENDATION_NOT_FOUND` | Recommendation not found |
| `NOTIFICATION_NOT_FOUND` | Notification not found |
| `DUPLICATE_EMAIL` | Email already registered |
| `VALIDATION_FAILED` | One or more input fields failed validation |
| `AI_UNAVAILABLE` | AI service failed after all retries |
| `DB_UNAVAILABLE` | Database connection failed |
| `RATE_LIMIT_EXCEEDED` | Too many requests from this IP |
| `OFFLINE_DUPLICATE` | Client UUID already exists (idempotent response returned) |

### 12.4 Error Recovery Strategies

| Scenario | Strategy |
|----------|----------|
| Database connection lost | Retry 3 times with 1s backoff; return 503 if all fail |
| AI API timeout | Retry 3 times (1s, 3s, 9s backoff); return 503 with `AI_UNAVAILABLE` |
| JWT key missing at startup | Crash immediately with clear log message |
| Invalid UUID in URL param | Return 404, never 500 |
| Unhandled promise rejection | Global handler logs error, returns 500 |
| Validation error | Return 422 with per-field details array |

### 12.5 Logging Requirements
- All 5xx errors must be logged with: timestamp, route, method, error stack, parent_id (if authenticated)
- All 4xx errors must be logged at WARN level
- No PII (email, name, phone) must appear in logs
- Log format: structured JSON for production, human-readable for development

---

## 13. Rate Limiting & Throttling

### 13.1 Global Rate Limit
- **100 requests per 15 minutes** per IP address
- Applied to all endpoints
- Returns 429 with `Retry-After` header when exceeded

### 13.2 Per-Endpoint Rate Limits

| Endpoint Group | Limit | Window |
|----------------|-------|--------|
| POST /auth/register | 5 requests | 1 hour per IP |
| POST /auth/login | 10 requests | 15 minutes per IP |
| POST /auth/forgot-password | 3 requests | 1 hour per IP |
| POST /auth/verify-otp | 5 requests | 10 minutes per IP |
| POST /children/:id/pantry (AI) | 20 requests | 1 hour per parent |
| All other authenticated routes | 100 requests | 15 minutes per IP |

### 13.3 Account-Level Lockout (separate from rate limiting)
- After **5 consecutive failed logins**, the account is locked for **15 minutes**
- Lockout is stored in the `locked_until` column in the `parents` table
- Lockout resets automatically after 15 minutes
- Successful login resets the `failed_login_count` to 0

### 13.4 Rate Limit Response
```json
{
  "error": "Too many requests, please try again later.",
  "code": "RATE_LIMIT_EXCEEDED",
  "retryAfter": 900
}
```

### 13.5 Throttling Headers
All responses must include:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 45
X-RateLimit-Reset: 1700000000
```

---

## 14. Data Migration Requirements

### 14.1 Overview
KuraSmart must support onboarding of parents who have existing paper-based child health records (e.g. from health centers, growth monitoring cards).

### 14.2 Supported Import Sources
| Source | Format | Priority |
|--------|--------|----------|
| Rwanda Child Health Booklet | Manual entry via app | High |
| Community Health Worker records | CSV upload (future) | Medium |
| Hospital growth charts | Manual entry via app | High |
| Previous digital apps | JSON export/import (future) | Low |

### 14.3 Manual Backfill Rules
- Parents may enter historical measurements with past `measurement_date` values
- System must accept any `measurement_date` that is not in the future
- Z-scores are calculated for all historical entries using the child's age at that date
- Growth faltering detection runs across historical entries in chronological order
- Duplicate detection uses client-provided UUID (`id` field in request body)

### 14.4 Data Validation During Migration
| Field | Rule |
|-------|------|
| measurement_date | Must be >= child's date_of_birth and <= today |
| age_months | Auto-calculated from DOB; client value is ignored |
| height_cm | Must be between 30–200 cm |
| weight_kg | Must be between 0.5–100 kg |
| muac_cm | Must be between 5–40 cm |

### 14.5 Rollout Strategy
1. **Phase 1**: App launch — parents enter current measurements only
2. **Phase 2** (Month 2): Enable historical backfill via the app UI
3. **Phase 3** (Month 4): CSV bulk import for Community Health Workers
4. **Phase 4** (Month 6): API integration with Rwanda Health Management Information System (HMIS)

---

## 15. Disaster Recovery Plan

### 15.1 Recovery Time & Point Objectives
| Metric | Target |
|--------|--------|
| Recovery Time Objective (RTO) | 4 hours |
| Recovery Point Objective (RPO) | 24 hours (daily backups) |

### 15.2 Backup Strategy
| Component | Frequency | Retention | Storage |
|-----------|-----------|-----------|---------|
| PostgreSQL full backup | Daily at 02:00 UTC | 30 days | AWS S3 |
| PostgreSQL WAL logs | Continuous | 7 days | AWS S3 |
| Application code | Every git push | Indefinite | GitHub |
| Environment variables | Manual | On change | AWS Secrets Manager |

### 15.3 Failure Scenarios & Recovery Steps

**Scenario A: Database Server Failure**
1. Detect via `/health/ready` returning 503
2. Alert on-call engineer via monitoring alert
3. Promote read replica to primary (if using RDS Multi-AZ)
4. Update `DATABASE_URL` in environment
5. Restart application servers
6. Verify `/health/ready` returns 200
7. Estimated recovery: 15–30 minutes

**Scenario B: Application Server Crash**
1. Process manager (PM2) auto-restarts the process
2. If restart fails 3 times, alert on-call engineer
3. Redeploy from last known good Docker image
4. Estimated recovery: 5–10 minutes

**Scenario C: Complete Data Loss**
1. Stop all write operations immediately
2. Restore latest daily backup to a new database instance
3. Apply WAL logs to minimize data loss
4. Point application to restored database
5. Notify affected users of data loss window
6. Estimated recovery: 2–4 hours

**Scenario D: AI API Unavailable**
1. Application automatically retries 3 times with exponential backoff
2. After all retries fail, return 503 with `AI_UNAVAILABLE` error
3. Nutritional assessments (z-scores) continue to work — only AI recipes are affected
4. No manual intervention required

**Scenario E: Compromised JWT Private Key**
1. Generate new RSA key pair immediately
2. Update `JWT_PRIVATE_KEY` and `JWT_PUBLIC_KEY` in environment
3. Restart all application instances
4. All existing tokens are immediately invalidated — users must log in again
5. Audit all recent API activity for suspicious requests
6. Estimated recovery: 30 minutes

### 15.4 Monitoring & Alerting
| Alert | Trigger | Channel |
|-------|---------|---------|
| DB connection failed | `/health/ready` fails 3 times | Email + SMS |
| High error rate | >5% of requests return 5xx | Email |
| Server down | No response for 60 seconds | Email + SMS |
| Disk usage high | >80% disk used | Email |
| Memory usage high | >85% RAM used | Email |

---

## 16. Compliance & Audit Requirements

### 16.1 Rwanda Law No. 058/2021 on Personal Data Protection

| Article | Requirement | Implementation |
|---------|-------------|----------------|
| Art. 4 — Lawful basis | Data collected only with consent | Registration includes explicit consent checkbox |
| Art. 5 — Purpose limitation | Data used only for nutrition monitoring | AI receives no PII; only age, status, ingredients |
| Art. 6 — Data minimization | Collect only what is necessary | No location, no device ID, no behavioral tracking |
| Art. 7 — Accuracy | Data must be kept accurate | Parents can update/delete their own records |
| Art. 8 — Storage limitation | Data not kept longer than necessary | Account deactivation removes active access |
| Art. 9 — Security | Appropriate technical measures | bcrypt-12, RS256 JWT, HTTPS, parameterized queries |
| Art. 17 — Right of access | Users can access their data | GET /parents/me, GET /children, GET /measurements |
| Art. 18 — Right to erasure | Users can delete their data | DELETE /parents/me deactivates account |
| Art. 19 — Data portability | Users can export their data | Future: GET /parents/me/export (Phase 2) |

### 16.2 Audit Log Requirements
Every audit log entry in the `audit_logs` table must capture:

| Field | Description |
|-------|-------------|
| parent_id | Who performed the action (nullable for anonymous) |
| event_type | What happened (see list below) |
| ip_address | Client IP address |
| user_agent | Client device/browser string |
| created_at | Exact timestamp with timezone |

### 16.3 Audited Event Types
| Event Type | Trigger |
|------------|---------|
| `REGISTER` | New parent account created |
| `VERIFY_OTP` | Email verified successfully |
| `LOGIN_SUCCESS` | Successful login |
| `LOGIN_FAIL` | Failed login attempt |
| `LOGOUT` | Explicit logout |
| `PASSWORD_RESET` | Password changed via reset token |
| `PASSWORD_CHANGE` | Password changed while logged in |
| `ACCOUNT_DEACTIVATED` | Parent deleted their account |
| `CHILD_CREATED` | New child profile added |
| `MEASUREMENT_CREATED` | New measurement recorded |
| `DATA_EXPORT` | Parent exported their data (future) |

### 16.4 Audit Log Retention
- Audit logs must be retained for a minimum of **2 years**
- Logs must not be deletable by parents (admin-only access)
- Logs must be stored in a separate table from application data

### 16.5 Data Residency
- All data must be stored within **Africa (Rwanda or nearest AWS region)**
- Recommended AWS region: `af-south-1` (Cape Town) or `eu-west-1` (Ireland) as fallback
- AI API calls to OpenAI send only non-PII data (age_months, nutritional_status, ingredients)

---

## 17. Assumptions & Dependencies

### 17.1 Technical Assumptions
| # | Assumption |
|---|------------|
| A1 | Parents have smartphones with Android 8+ or iOS 13+ |
| A2 | Parents have intermittent internet access (offline sync is required) |
| A3 | PostgreSQL 14+ is available in the deployment environment |
| A4 | Node.js 20 LTS is available in the deployment environment |
| A5 | OpenAI API remains available and pricing stays within budget |
| A6 | Client app generates valid UUIDs v4 for offline sync |
| A7 | All measurements are entered by parents, not auto-detected by devices |
| A8 | The system handles one child per measurement session |

### 17.2 Business Assumptions
| # | Assumption |
|---|------------|
| B1 | Community Health Workers will assist parents with initial onboarding |
| B2 | Parents are the sole users — no multi-user household accounts in v1 |
| B3 | The app is used in Rwanda; Kinyarwanda and English are the only languages needed |
| B4 | WHO growth standards apply to all children regardless of ethnicity |
| B5 | Nutritional status classification follows Rwanda Ministry of Health guidelines |

### 17.3 External Dependencies
| Dependency | Purpose | Risk if Unavailable |
|------------|---------|---------------------|
| OpenAI API | AI recipe recommendations | Recommendations fail; rest of app works |
| Firebase Cloud Messaging | Push notifications | Notifications not delivered to device |
| PostgreSQL | All data storage | Complete outage |
| AWS S3 | Database backups | No backups; data loss risk increases |
| SMTP/SMS Provider | OTP delivery | Registration and password reset fail |

---

## 18. Constraints

### 18.1 Technical Constraints
| Constraint | Detail |
|------------|--------|
| Language | JavaScript (Node.js) only — no TypeScript in v1 |
| Database | PostgreSQL only — no ORM (raw SQL for performance and control) |
| Authentication | JWT RS256 only — no OAuth or social login in v1 |
| API style | REST only — no GraphQL in v1 |
| File uploads | Not supported in v1 — no profile photos or document uploads |
| Real-time | No WebSockets in v1 — polling only for notifications |
| Node version | Must run on Node.js 20 LTS |
| Max request size | 1MB JSON body limit |

### 18.2 Budget Constraints
| Item | Constraint |
|------|------------|
| AI API | Must use `gpt-4o-mini` (not `gpt-4o`) to minimize cost |
| Infrastructure | Must fit within free tier or minimal cost during pilot phase |
| Third-party services | No paid SMS provider in v1 — OTP logged to console in development |

### 18.3 Timeline Constraints
| Milestone | Target |
|-----------|--------|
| Backend API complete | End of current sprint |
| Mobile app integration | 2 weeks after backend |
| Pilot launch (50 families) | 1 month after integration |
| Full launch | 3 months after pilot |

### 18.4 Regulatory Constraints
| Constraint | Detail |
|------------|--------|
| Data residency | No personal data may leave Rwanda without consent (Law 058/2021) |
| AI data privacy | No PII may be sent to external AI APIs |
| Audit logs | Must be retained for 2 years minimum |
| Password policy | Minimum 8 chars, 1 uppercase, 1 digit, 1 special character (enforced) |
| Account lockout | Must lock after 5 failed attempts (security policy) |

### 18.5 Scalability Constraints
| Metric | v1 Target | Notes |
|--------|-----------|-------|
| Concurrent users | 500 | Single server deployment |
| Database connections | 20 (pool max) | Increase for production scale |
| AI requests | 20/hour per parent | Rate limited to control cost |
| Response time | <500ms for 95% of requests | Excluding AI endpoints |
| AI response time | <15 seconds | With 3-retry timeout |

---

*Document version: 1.0 | Last updated: 2025 | Project: KuraSmart Backend SRS*
