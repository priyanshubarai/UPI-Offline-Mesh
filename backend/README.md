# Backend — UPI Offline Mesh

> Low-level engineering documentation for the Express/TypeScript backend. Audience: a backend engineer who wants to understand the implementation deeply.

**Stack:** Express 5.2.1 · TypeScript (ESM) · Zod 4.4.3 · Node.js 20+ · In-memory repositories

---

## Backend Responsibilities

| Owns (Backend) | Does NOT Own |
|----------------|--------------|
| Accounts & balances (source of truth) | Mesh topology / devices |
| Transaction ledger & settlement | Packet propagation / gossip |
| Hybrid encryption (AES-GCM + RSA-OAEP) | 4G connectivity simulation |
| Idempotency (SHA-256 ciphertext hash) | Bridge eligibility / manual upload |
| Freshness / replay protection (`signedAt` + `nonce`) | Local activity log |
| Validation (Zod runtime schemas) | Frontend UI state |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Express App                               │
├─────────────────────────────────────────────────────────────────┤
│  middleware: helmet, cors, morgan, express-slow-down, json     │
├─────────────────────────────────────────────────────────────────┤
│  Router                                                          │
│  ├── GET  /health                   — Health check              │
│  ├── GET  /server-key               — RSA public key (base64)   │
│  ├── POST /demo/send                — DemoController            │
│  ├── POST /bridge/ingest            — BridgeController          │
│  ├── GET  /info/accounts            — InfoController            │
│  ├── GET  /info/transactions        — InfoController            │
│  └── /mesh/*                        — MeshController (stubs)    │
├─────────────────────────────────────────────────────────────────┤
│  Services                                                        │
│  ├── CryptoService      — AES-256-GCM + RSA-OAEP + hashCipherText│
│  ├── DemoService        — createPacket (PaymentInstruction → MeshPacket)│
│  ├── IngestService      — Pipeline: hash → claim → decrypt → freshness → settle│
│  ├── SettlementService  — debit/credit + Transaction save       │
│  ├── IdempotencyService — Map-based claim + TTL eviction        │
│  ├── AccountsService    — AccountRepository façade              │
│  └── getServerKey       — Load public.pem                       │
├─────────────────────────────────────────────────────────────────┤
│  Repositories                                                    │
│  ├── AccountsRepository  — In-memory Account[]                  │
│  └── TransactionRepository — In-memory Transaction[] + packetHash unique check│
└─────────────────────────────────────────────────────────────────┘
```

---

## Folder Structure

```
backend/
├── src/
│   ├── app.ts                      # Express setup + middleware + router mount
│   ├── router/
│   │   ├── main.route.ts           # /health, /server-key, /demo/send, /bridge/ingest, /mesh/*, /info/*
│   │   ├── mesh.route.ts           # /mesh/inject, /gossip, /flush (stubs)
│   │   └── info.route.ts           # /info/accounts, /info/transactions
│   ├── controllers/
│   │   ├── demo.controller.ts      # POST /demo/send → DemoService
│   │   ├── bridge.controller.ts    # POST /bridge/ingest → IngestService
│   │   ├── info.controller.ts      # GET /info/accounts, /info/transactions
│   │   ├── mesh.controller.ts      # Stubs: inject, gossip, flush
│   │   └── serverKey.controller.ts # GET /server-key
│   ├── service/
│   │   ├── crypto.service.ts       # AES-256-GCM + RSA-OAEP + hashCipherText
│   │   ├── demo.service.ts         # createPacket (PaymentInstruction → MeshPacket)
│   │   ├── ingest.service.ts       # Pipeline: hash → claim → decrypt → freshness → settle
│   │   ├── settlement.service.ts   # debit/credit + Transaction save
│   │   ├── accounts.service.ts     # AccountService (repo façade)
│   │   ├── idempotency.service.ts  # Map-based claim + evictExpired
│   │   └── getServerKey.service.ts # Load public.pem
│   ├── repository/
│   │   ├── accounts.repository.ts  # In-memory Account[]
│   │   └── transaction.repository.ts # In-memory Transaction[] + packetHash unique check
│   ├── models/
│   │   ├── accounts.model.ts       # Account interface
│   │   ├── meshPacket.model.ts     # MeshPacket interface
│   │   └── transaction.model.ts    # TransactionRepository interface
│   └── types/
│       └── schema.ts               # Zod schemas + inferred types
├── keys/
│   ├── private.pem                 # RSA-2048 private key
│   └── public.pem                  # RSA-2048 public key
├── package.json
├── tsconfig.json
└── .env.example
```

---

## Domain Models

### Account (`models/accounts.model.ts`)
```typescript
interface Account {
  id: number;
  name: string;
  vpa: string;
  balance: number;
  createdAt: Date;
  updatedAt: Date;
}
```

### Transaction (`types/schema.ts` → inferred)
```typescript
interface Transaction {
  id: number;
  packetHash: string;      // SHA-256(ciphertext) — 64 hex chars
  senderVpa: string;
  receiverVpa: string;
  amount: number;
  signedAt: Date;          // from PaymentInstruction
  settledAt: Date;         // server time at settlement
  bridgeNodeId: string;    // from x-bridge-node-id header
  hopCount: number;        // from x-hop-count header
  status: 'SETTLED' | 'REJECTED';
}
```

### MeshPacket (`models/meshPacket.model.ts` + `types/schema.ts`)
```typescript
// Wire format (outer wrapper, readable by relays)
interface MeshPacket {
  packetId: string;        // UUID
  ttl: number;             // Time-to-live (starts at 5)
  createdAt: number;       // epoch ms
  ciphertext: string;      // Base64 hybrid-encrypted payload
}
```

### PaymentInstruction (Encrypted Payload, `types/schema.ts`)
```typescript
interface PaymentInstruction {
  senderVpa: string;
  receiverVpa: string;
  amount: number;
  pinHash: string;         // SHA-256(PIN) — client-side
  nonce: string;           // UUID — unique per payment
  signedAt: number;        // epoch ms — creation timestamp
}
```

**Outer vs Inner:**
| MeshPacket (Outer) | PaymentInstruction (Inner, Encrypted) |
|--------------------|---------------------------------------|
| `packetId` (UUID) | `senderVpa` |
| `ttl` (0-5) | `receiverVpa` |
| `createdAt` (ms) | `amount` |
| `ciphertext` (Base64) | `pinHash` (SHA-256) |
| | `nonce` (UUID) |
| | `signedAt` (ms) |

---

## API Architecture

All endpoints under `/api` (mounted in `app.ts`):

| Method | Path | Controller | Purpose |
|--------|------|------------|---------|
| GET | `/health` | inline | Health check |
| GET | `/server-key` | `serverKeyController` | RSA public key (base64) |
| POST | `/demo/send` | `demoController` | Create MeshPacket from payment details |
| POST | `/bridge/ingest` | `ingestBridgeData` | Ingest packet from bridge → settlement |
| GET | `/info/accounts` | `getAccounts` | All accounts + balances |
| GET | `/info/transactions` | `getTransactions` | Last 20 transactions (desc) |
| GET | `/mesh/inject` | `injectMeshData` | **Stub** — returns mock response |
| GET | `/mesh/gossip` | `getMeshGossip` | **Stub** — returns empty array |
| GET | `/mesh/flush` | `flushMeshData` | **Stub** — returns mock response |

---

### POST /api/demo/send

**Request:**
```json
{
  "senderVpa": "alice@upi",
  "receiverVpa": "bob@upi",
  "amount": 500,
  "pinHash": "a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3"
}
```

**Validation:** `DemoSendSchema` (Zod) — all fields required, amount > 0.

**Response (200):**
```json
{
  "packetId": "550e8400-e29b-41d4-a716-446655440000",
  "ttl": 5,
  "createdAt": 1730000000000,
  "ciphertext": "base64-encoded-RSA-and-AES-blob"
}
```

**Flow:** `DemoService.createPacket()` → `PaymentInstruction` → `Crypto.encrypt()` → `MeshPacket`.

---

### POST /api/bridge/ingest

**Headers:**
```
x-bridge-node-id: stranger2
x-hop-count: 3
```

**Request:**
```json
{
  "data": {
    "packetId": "550e8400-e29b-41d4-a716-446655440000",
    "ttl": 2,
    "createdAt": 1730000000000,
    "ciphertext": "base64-encoded-RSA-and-AES-blob"
  }
}
```

**Validation:** 
- Body: `MeshPacketSchema` (via `req.body.data`)
- Headers: `BridgeHeadersSchema` (defaults: `unknown`, `0`)

**Response (201):**
```json
{
  "success": true,
  "message": "Bridge data ingested successfully",
  "data": {
    "ingestResult": {
      "outcome": "SETTLED",
      "packetHash": "a3f8c9...",
      "reason": null,
      "transactionId": 42
    },
    "ingestedAt": "2026-09-05T20:05:13.579Z",
    "recordsProcessed": 0
  }
}
```

**Outcomes:** `SETTLED` | `DUPLICATE_DROPPED` | `INVALID`

---

### GET /api/info/accounts

**Response (200):**
```json
{
  "success": true,
  "message": "Accounts retrieved successfully",
  "data": {
    "accounts": [
      {"id":1,"name":"Alice","vpa":"alice@upi","balance":5000,"createdAt":"...","updatedAt":"..."},
      {"id":2,"name":"Bob","vpa":"bob@upi","balance":3000,"createdAt":"...","updatedAt":"..."},
      {"id":3,"name":"Carol","vpa":"carol@upi","balance":4000,"createdAt":"...","updatedAt":"..."},
      {"id":4,"name":"Dave","vpa":"dave@upi","balance":3500,"createdAt":"...","updatedAt":"..."}
    ],
    "total": 4,
    "retrievedAt": "2026-09-05T20:05:13.579Z"
  }
}
```

---

### GET /api/info/transactions

**Response (200):**
```json
{
  "success": true,
  "message": "Transactions retrieved successfully",
  "data": {
    "transactions": [
      {
        "id": 1,
        "packetHash": "a3f8c9...",
        "senderVpa": "alice@upi",
        "receiverVpa": "bob@upi",
        "amount": 500,
        "signedAt": "2026-09-05T19:50:00.000Z",
        "settledAt": "2026-09-05T20:05:13.579Z",
        "bridgeNodeId": "stranger2",
        "hopCount": 3,
        "status": "SETTLED"
      }
    ],
    "total": 1,
    "retrievedAt": "2026-09-05T20:05:13.579Z"
  }
}
```

---

### GET /api/server-key

**Response (200):**
```json
{
  "success": true,
  "message": "Server key retrieved successfully",
  "data": {
    "publicKey": "-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----",
    "algorithm": "RSA-2048 / OAEP-SHA256",
    "hybridScheme": "RSA-OAEP encrypts an AES-256-GCM session key"
  }
}
```

---

## Validation (Zod)

**Why Runtime Validation?**
TypeScript types are erased at compile time. HTTP requests arrive as untyped JSON. Zod validates at the boundary.

**Schemas (`src/types/schema.ts`):**

| Schema | Fields | Notes |
|--------|--------|-------|
| `BridgeHeadersSchema` | `x-bridge-node-id` (string, default "unknown"), `x-hop-count` (coerce.number, int, min 0, default 0) | Parsed from `req.headers` |
| `MeshPacketSchema` | `packetId` (string), `ttl` (int ≥0), `createdAt` (int ≥0), `ciphertext` (string) | Validates `req.body.data` |
| `PaymentInstructionSchema` | `senderVpa`, `receiverVpa`, `amount` (positive), `pinHash`, `nonce`, `signedAt` (int ≥0) | Used internally after decrypt |
| `TransactionSchema` | `id`, `packetHash` (64 hex), `senderVpa`, `receiverVpa`, `amount`, `signedAt` (Date), `settledAt` (Date), `bridgeNodeId`, `hopCount`, `status` (SETTLED/REJECTED) | Repository-level |
| `DemoSendSchema` | `senderVpa`, `receiverVpa`, `amount` (positive), `pinHash` | POST /demo/send body |
| `TransactionStatusSchema` | Enum: SETTLED, REJECTED | |

**Usage Pattern:**
```typescript
const parsed = DemoSendSchema.safeParse(req.body);
if (!parsed.success) {
  return res.status(400).json({ error: "Invalid request", details: parsed.error.flatten() });
}
const packet = demoService.createPacket(parsed.data.senderVpa, ...);
```

---

## Crypto Architecture

### Constants (`Crypto` class)
```typescript
static readonly GCM_IV_BYTES = 12;           // 96 bits — GCM standard
static readonly GCM_TAG_BYTES = 16;          // 128 bits — auth tag
static readonly RSA_ENCRYPTED_KEY_BYTES = 256; // RSA-2048 output
static readonly AES_KEY_BYTES = 32;          // AES-256
```

### Encrypt (`Crypto.encrypt`)

```mermaid
flowchart LR
    PI[PaymentInstruction] --> JSON[JSON.stringify]
    JSON --> PT[Buffer from UTF-8]
    PT --> AES[AES-256-GCM]
    AES -->|random 32B key| EK[Encrypted AES Key]
    AES -->|random 12B IV| IV[12-byte IV]
    AES -->|auth tag| TAG[16-byte auth tag]
    AES --> CT[AES Ciphertext]
    EK --> RSA[RSA-2048-OAEP-SHA256]
    RSA --> REK[RSA Encrypted Key 256B]
    REK --> PACK[Buffer.concat]
    IV --> PACK
    CT --> PACK
    TAG --> PACK
    PACK --> B64[Base64]
    B64 --> MP[MeshPacket.ciphertext]
```

**Wire Format (concatenated):**
```
[ RSA Encrypted AES Key (256B) ][ IV (12B) ][ AES Ciphertext (variable) ][ GCM Auth Tag (16B) ]
```

### Decrypt (`Crypto.decrypt`)

```mermaid
flowchart LR
    B64[Base64 ciphertext] --> BUF[Buffer]
    BUF --> UNPACK[Unpack by fixed offsets]
    UNPACK --> REK[Encrypted AES Key 0:256]
    UNPACK --> IV[IV 256:268]
    UNPACK --> CT[Ciphertext 268:-16]
    UNPACK --> TAG[Auth Tag -16:]
    REK --> RSA_DEC[RSA privateDecrypt OAEP-SHA256]
    RSA_DEC --> AES_KEY[32-byte AES key]
    AES_KEY --> AES_DEC[AES-256-GCM Decipher]
    IV --> AES_DEC
    TAG --> AES_DEC.setAuthTag (BEFORE final)
    CT --> AES_DEC
    AES_DEC --> PT[Plaintext Buffer]
    PT --> JSON[UTF-8 string]
    JSON --> PARSE[JSON.parse]
    PARSE --> PI[PaymentInstruction]
```

**Critical:** `decipher.setAuthTag(authTag)` **must be called before `decipher.final()`** — otherwise GCM auth fails.

### Ciphertext Hash (`Crypto.hashCipherText`)
```typescript
hashCipherText(base64Ciphertext: string): string {
  return crypto.createHash('sha256')
    .update(base64Ciphertext, 'utf8')
    .digest('hex');  // 64 hex chars
}
```
Used as **idempotency key** and **transaction `packetHash`**.

### Key Loading (`loadKey`)
```typescript
private loadKey(filename: string): string {
  const keyPath = path.resolve(process.cwd(), 'keys', filename);
  if (!fs.existsSync(keyPath)) throw new Error(`RSA key not found: ${keyPath}`);
  return fs.readFileSync(keyPath, 'utf8');
}
```
Loads `keys/private.pem` and `keys/public.pem` from project root.

---

## Idempotency

### Mechanism
```typescript
class IdempotencyService {
  private readonly seen: Map<string, Date> = new Map();
  private readonly ttlSeconds = 86400; // 24 hours

  claim(packetHash: string): boolean {
    const now = new Date();
    const prev = this.seen.get(packetHash);
    if (prev === undefined) {
      this.seen.set(packetHash, now);
    }
    return prev === undefined; // true = first claimant
  }

  evictExpired(): void {
    const cutoff = new Date(Date.now() - this.ttlSeconds * 1000);
    for (const [hash, seenAt] of this.seen.entries()) {
      if (seenAt < cutoff) this.seen.delete(hash);
    }
  }
}
```

### Why SHA-256(ciphertext)?
- Ciphertext is **GCM-authenticated** — identical legitimate deliveries produce identical ciphertext
- `packetId` is in the **outer wrapper** — a malicious relay can rewrite it
- Hash is computed **before decryption** — duplicates rejected without any crypto work

### Concurrency
- `Map.get/set` is atomic in single-threaded Node.js
- Production: **Redis `SET key NX EX 86400`** — same semantics, distributed

---

## Settlement

### Flow (`SettlementService.settle`)

```mermaid
flowchart TD
    A[PaymentInstruction + packetHash + bridgeNodeId + hopCount] --> B{Validate senderVpa}
    B -- missing --> C[Return INVALID: no_sender_id]
    B -- ok --> D{Validate receiverVpa}
    D -- missing --> E[Return INVALID: no_receiver_id]
    D -- ok --> F{Validate amount > 0}
    F -- no --> G[Return INVALID: no_amount]
    F -- ok --> H[Load sender Account]
    H -- not found --> I[Return INVALID: no_sender_account]
    H -- ok --> J[Load receiver Account]
    J -- not found --> K[Return INVALID: no_receiver_account]
    J -- ok --> L{sender.balance >= amount?}
    L -- no --> M[Return INVALID: insufficient_balance]
    L -- yes --> N[sender.balance -= amount]
    N --> O[receiver.balance += amount]
    O --> P[accountsRepository.save(sender)]
    P --> Q[accountsRepository.save(receiver)]
    Q --> R[Create Transaction SETTLED]
    R --> S[transactionRepository.save]
    S --> T[Return Transaction]
```

### Transaction Statuses
| Status | When |
|--------|------|
| `SETTLED` | Balance sufficient, all validations pass |
| `REJECTED` | Insufficient balance, missing account, invalid amount, stale/future-dated packet |

### Known Limitation: Transaction ID Collision
```typescript
// transaction.repository.ts
let nextId = 1;
// ...
if (transaction.id === undefined) transaction.id = nextId++;
```
Resets on server restart. Two transactions may show `id: 1`. **Demo limitation only.**

---

## Freshness / Replay Protection

### Two-Layer Defense (Inside Encrypted Payload)

| Check | Threshold | Reason |
|-------|-----------|--------|
| **Stale** | `signedAt` older than 24h (86,400s) | Prevents replay of old packets |
| **Future-dated** | `signedAt` > 5min in future (`ageSeconds < -300`) | Prevents clock-skew attacks |

**Code (`IngestService`):**
```typescript
const ageSeconds = Math.floor((Date.now() - paymentInstruction.signedAt) / 1000);
if (ageSeconds > IngestService.maxAgeSeconds) return INVALID: stale_packet;
if (ageSeconds < -300) return INVALID: future_dated_packet;
```

### Nonce (`crypto.randomUUID()`)
- Generated per payment in `DemoService.createPacket()`
- Two legitimate ₹100 payments Alice→Bob have **different nonces** → different ciphertexts → different hashes → both settle
- A **replay** of one specific packet is byte-identical → idempotency catches it

---

## Bridge Ingestion Pipeline (Ordered)

```mermaid
flowchart TB
    A[POST /bridge/ingest] --> B[1. Validate Request<br/>Zod: MeshPacketSchema + BridgeHeadersSchema]
    B --> C[2. Hash Ciphertext<br/>SHA-256(base64Ciphertext) → packetHash]
    C --> D[3. Idempotency Claim<br/>IdempotencyService.claim(packetHash)]
    D -- false --> E[Return DUPLICATE_DROPPED]
    D -- true --> F[4. Decrypt<br/>Crypto.decrypt(ciphertext) → PaymentInstruction]
    F -- throws --> G[Return INVALID: decryption_failed]
    F -- ok --> H[5. Freshness Check<br/>signedAt age: ≤24h, not future >5min]
    H -- fail --> I[Return INVALID: stale_packet / future_dated_packet]
    H -- ok --> J[6. Settlement<br/>SettlementService.settle]
    J --> K[Return SETTLED / REJECTED]
```

### Why This Ordering Matters
| Stage | Before | Reason |
|-------|--------|--------|
| 1. Validate | — | Fail fast on malformed requests |
| 2. Hash | 1 | Hash is cheap; needed for idempotency key |
| 3. Idempotency | 2 | **Reject duplicates BEFORE any crypto/DB work** |
| 4. Decrypt | 3 | Only decrypt if first claimant |
| 5. Freshness | 4 | Only validate time if decrypt succeeded |
| 6. Settle | 5 | Only touch balances/DB if all checks pass |

---

## Error Handling

### `ApiError` Class (`frontend/api/types.ts` — shared)
```typescript
class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly data?: unknown
  ) { super(message); this.name = 'ApiError'; }
}
```

### HTTP Status Mapping
| Condition | Status | Response |
|-----------|--------|----------|
| Zod validation fail | 400 | `{ error, details }` |
| Duplicate packet | 201 | `{ outcome: "DUPLICATE_DROPPED", ... }` |
| Decryption fail | 201 | `{ outcome: "INVALID", reason: "decryption_failed" }` |
| Stale/future packet | 201 | `{ outcome: "INVALID", reason: "stale_packet" }` |
| Insufficient balance | 201 | `{ outcome: "INVALID", reason: "insufficient_balance" }` |
| Settlement success | 201 | `{ outcome: "SETTLED", transactionId }` |
| Unexpected error | 500 | `{ success: false, message, error }` |

**Note:** Business-level failures (duplicate, invalid, rejected) return **201** with `outcome` in body — the HTTP request succeeded; the payment didn't.

---

## Security Model

| Actor | Can See | Cannot See |
|-------|---------|------------|
| **Relay Device** | `packetId`, `ttl`, `createdAt`, `ciphertext` (opaque) | `amount`, `senderVpa`, `receiverVpa`, `pinHash`, `nonce`, `signedAt` |
| **Bridge Node** | Same as relay + uploads to backend | Payment plaintext |
| **Backend** | Everything after decrypt | — |
| **Attacker (packet capture)** | Outer wrapper only | Plaintext (GCM auth tag prevents tampering) |

### What the System Guarantees
- ✅ Confidentiality: Only backend (private key holder) can decrypt
- ✅ Integrity: Any bit-flip → GCM auth tag verification fails → `INVALID`
- ✅ Idempotency: Same ciphertext → same hash → exactly one settlement
- ✅ Replay protection: `signedAt` + `nonce` inside encrypted payload

### What the System Does NOT Guarantee
- ❌ Offline proof of funds (sender could be empty at settlement time)
- ❌ Double-spend prevention offline (two packets, different nonces, both valid until settlement)
- ❌ Bridge authentication (no mTLS/certificates in demo)
- ❌ Metadata privacy (relay knows "a packet exists")

---

## Engineering Challenges & Solutions

| Challenge | Root Cause | Solution |
|-----------|------------|----------|
| **Java → TypeScript migration** | Spring Boot services, JPA, `ConcurrentHashMap` → Express, in-memory, `Map` | Ported logic 1:1; `putIfAbsent` → `Map.get/set` atomic check |
| **ESM module system** | `"type": "module"` in package.json; `__dirname` unavailable | `import.meta.url` + `fileURLToPath` for paths; `.js` extensions in imports |
| **AES-GCM tag handling** | `decipher.setAuthTag()` must precede `final()` | Fixed ordering in `Crypto.decrypt()`; added length validation |
| **RSA key path resolution** | `fs.readFileSync` with relative path fails in ESM | `path.resolve(process.cwd(), 'keys', filename)` |
| **In-memory repositories** | No persistence across restarts | Acceptable for demo; production → PostgreSQL + Drizzle |
| **Idempotency Map** | `ConcurrentHashMap` → `Map` (single-threaded Node is fine) | Added `evictExpired()` for 24h TTL cleanup |
| **Duplicate bridge ingestion** | Frontend could re-upload same packet | Frontend `uploadedPacketIds` + backend idempotency on ciphertext hash |
| **Transaction ID collision** | `nextId` counter resets on restart | Documented as demo limitation; production → DB sequence/UUID |
| **AES-GCM IV/tag extraction** | Buffer slicing offsets error-prone | Fixed offsets with constants; minimum size validation |

---

## Production Hardening

| Demo | Production |
|------|------------|
| In-memory `Account[]` + `Transaction[]` | PostgreSQL + Drizzle ORM (migrations, relations) |
| `Map<string, Date>` idempotency (24h TTL) | Redis `SET key NX EX 86400` (distributed, survives restart) |
| RSA keypair from `keys/*.pem` | Private key in HSM / AWS KMS / HashiCorp Vault; rotation policy |
| `POST /demo/send` creates packet server-side | Same logic on Android (Kotlin) / iOS (Swift) client |
| Simulated mesh | Real BLE GATT / Wi-Fi Direct / Android Nearby Connections |
| No auth on `/bridge/ingest` | mTLS or signed bridge-node certificates (JWT/JWS) |
| No rate limiting | Per-bridge rate limit + per-sender velocity check |
| Console logs | Structured JSON logs → SIEM; alerts on `INVALID` spikes |
| H2 console exposed | Disabled |
| Demo VPAs, fixed PINs (`1234`) | Real KYC'd users, VPA resolution, hardware-backed PIN (TEE/StrongBox) |
| Single settlement service | Integration with NPCI / bank core / UPI switch |
| No audit trail | Immutable audit log for every ingestion/settlement |

---

## Running the Backend

### Development (Local)

```bash
cd backend
pnpm install          # Installs dependencies
pnpm dev              # tsx watch src/app.ts (port 5000, auto-reload)
pnpm build            # tsc → dist/
pnpm start            # node dist/app.js
pnpm run lint         # ESLint (source files)
pnpm exec tsc --noEmit # TypeScript type check
```

### Environment (`.env`)
```bash
PORT=5000
NODE_ENV=development
# DATABASE_URL=postgresql://...  # For Drizzle/PostgreSQL
# RSA_PRIVATE_KEY_PATH=...       # Alternative to keys/private.pem
# RSA_PUBLIC_KEY_PATH=...        # Alternative to keys/public.pem
```

### Production Deployment

#### Environment Variables

**Required:**
```bash
# .env.production
PORT=5000
NODE_ENV=production
DATABASE_URL=<your-neon-or-postgres-url>
CORS_ORIGIN=https://your-frontend-domain.com
RSA_PRIVATE_KEY_PATH=/secure/path/to/private.pem
RSA_PUBLIC_KEY_PATH=/secure/path/to/public.pem
```

**Key Management:**
- **Never commit production RSA keys to Git**
- Production keys must be mounted at runtime (Kubernetes secrets, Docker secrets, AWS Secrets Manager, HashiCorp Vault, etc.)
- The application loads keys from `RSA_PRIVATE_KEY_PATH` and `RSA_PUBLIC_KEY_PATH` environment variables
- For local development, keys in `backend/keys/` are used (gitignored)

#### Build & Start

```bash
cd backend
pnpm install --frozen-lockfile
pnpm run build    # tsc → dist/
pnpm run start    # node dist/app.js
```

#### CORS Configuration

- Set `CORS_ORIGIN` to your production frontend origin (e.g., `https://app.example.com`)
- For multiple origins, use comma-separated values: `https://app.example.com,https://admin.example.com`
- Development defaults to `false` (blocked) — configure via `.env` locally if needed

#### Health Check

- `GET /health` returns `{ "status": "ok" }` — suitable for load balancer / k8s liveness probe

#### Process Management

- Use PM2, systemd, or equivalent for production process management
- Example PM2: `pm2 start dist/app.js --name upi-mesh-backend`

#### Reverse Proxy

- Terminate TLS at Nginx/Traefik/Cloudflare
- Proxy `/api/*` to backend

#### Drizzle Commands (for PostgreSQL)

```bash
pnpm db:generate   # Generate migrations
pnpm db:push       # Push schema to DB
pnpm db:migrate    # Run migrations
pnpm db:studio     # Drizzle Studio UI
```

---

## Testing

No automated test suite currently exists in the backend. Verification is via:

1. **Frontend E2E** (Reticle) — exercises `/demo/send`, `/bridge/ingest`, `/info/accounts`, `/info/transactions`
2. **Manual API testing** — `curl` or Postman against running server
3. **TypeScript + Lint** — `pnpm exec tsc --noEmit` + `pnpm run lint`

### Suggested Test Coverage (Not Implemented)
| Test | What It Would Check |
|------|---------------------|
| `encryptDecryptRoundTrip` | `Crypto.decrypt(Crypto.encrypt(pi)) === pi` |
| `tamperedCiphertextRejected` | Flip 1 bit in ciphertext → `decrypt` throws |
| `idempotencyConcurrency` | 3 concurrent `ingest` with same packet → 1 `SETTLED`, 2 `DUPLICATE_DROPPED` |
| `stalePacketRejected` | `signedAt` = `Date.now() - 90000000` → `INVALID` |
| `futurePacketRejected` | `signedAt` = `Date.now() + 600000` → `INVALID` |
| `insufficientBalanceRejected` | Alice balance 100, send 200 → `INVALID` |

---

## Key Files Quick Reference

| File | Purpose |
|------|---------|
| `src/app.ts` | Express setup, middleware, router mount |
| `src/router/main.route.ts` | All API route registration |
| `src/controllers/bridge.controller.ts` | POST `/bridge/ingest` → `IngestService` |
| `src/controllers/demo.controller.ts` | POST `/demo/send` → `DemoService` |
| `src/controllers/info.controller.ts` | GET `/info/accounts`, `/info/transactions` |
| `src/service/crypto.service.ts` | **Core crypto** — encrypt/decrypt/hash (242 lines) |
| `src/service/ingest.service.ts` | **Ingestion pipeline** — 6 stages (94 lines) |
| `src/service/settlement.service.ts` | Debit/credit + Transaction save (137 lines) |
| `src/service/idempotency.service.ts` | Map-based claim + TTL eviction (28 lines) |
| `src/service/demo.service.ts` | PaymentInstruction → MeshPacket (30 lines) |
| `src/repository/accounts.repository.ts` | In-memory Account[] + CRUD |
| `src/repository/transaction.repository.ts` | In-memory Transaction[] + packetHash unique |
| `src/types/schema.ts` | **All Zod schemas** + inferred types |
| `keys/private.pem`, `keys/public.pem` | RSA-2048 keypair |

---

## License

MIT License.