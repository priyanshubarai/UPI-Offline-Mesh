# UPI Offline Mesh

> **Mesh-routed deferred payment settlement over untrusted intermediaries** — A TypeScript/Next.js + Express system demonstrating how UPI-style payments can survive zero-connectivity environments using device-to-device gossip, hybrid encryption, and atomic idempotency.

**Stack:** Next.js 16 · React 19 · TypeScript · Zustand 5 · TanStack Query 5 · Express 5 · Zod 4 · Tailwind CSS v4

---

## Problem Statement

Traditional UPI requires continuous internet connectivity. In environments with no connectivity (basements, rural areas, transit), payments fail entirely. This project explores **mesh-routed deferred settlement**: a payment is created offline, encrypted into an opaque packet, propagated through a simulated device mesh via gossip, eventually reaches a device with connectivity (a "bridge"), and is uploaded to the backend for settlement.

**Three hard problems this architecture solves:**

| Problem | Solution |
|---------|----------|
| **Untrusted intermediaries** | Hybrid RSA-OAEP + AES-256-GCM encryption — relay devices see only opaque ciphertext; any bit-flip breaks the GCM auth tag and the backend rejects the packet |
| **Duplicate storm** | Atomic idempotency on SHA-256(ciphertext) — concurrent bridge uploads of the same packet settle exactly once (in-memory `Map` with `putIfAbsent` semantics; production → Redis `SET NX EX`) |
| **Replay attacks** | Two-layer protection inside the encrypted payload (which an attacker cannot modify without breaking GCM): `signedAt` timestamp (max 24h age, not future-dated >5min) + `nonce` (UUID per payment) |

---

## Evolution from the Original Java Architecture

| Aspect | Original (Java/Spring Boot) | Current (TypeScript/Next.js + Express) |
|--------|-----------------------------|----------------------------------------|
| **Mesh simulation** | Backend-owned (`MeshSimulatorService`, `VirtualDevice`) | Frontend-owned (`meshStore.ts`, `gossipFullCycle`) |
| **Device state** | Server-side in-memory | Client-side Zustand + localStorage persistence |
| **Gossip protocol** | Server-driven rounds | Client-driven fan-out BFS |
| **4G connectivity** | `hasInternet` boolean on `VirtualDevice` | Dynamic simulation via `rng.ts` + interval |
| **Bridge upload** | `/api/mesh/flush` (server-initiated) | Manual button → `/api/bridge/ingest` |
| **Frontend** | Server-rendered Thymeleaf (`dashboard.html`) | React SPA with TanStack Query + Zustand |
| **Crypto/Idempotency/Settlement** | Backend services | Backend services (preserved logic, ported to TS) |

**Why the shift?** Moving mesh simulation to the frontend enables:
- Real-time, interactive visualization of packet propagation
- True offline-first UX (the mesh works without any backend)
- Separation of concerns: **frontend = mesh physics; backend = financial truth**

---

## Current Architecture

```mermaid
flowchart TB
    subgraph FE[Frontend — Next.js / React]
        UI[Dashboard UI]
        ZS[Zustand Store<br/>devices, topology, packets,<br/>packetVisited, activity, 4G]
        TQ[TanStack Query<br/>accounts, transactions,<br/>mutations]
        AC[API Client<br/>fetch wrapper]
    end

    subgraph BE[Backend — Express / TypeScript]
        RT[Router]
        DL[DemoController<br/>/demo/send]
        BL[BridgeController<br/>/bridge/ingest]
        IL[InfoController<br/>/info/accounts, /info/transactions]
        
        IS[IngestService<br/>hash → claim → decrypt → freshness → settle]
        SS[SettlementService<br/>debit/credit + ledger]
        ID[IdempotencyService<br/>SHA-256 ciphertext hash]
        CS[CryptoService<br/>AES-256-GCM + RSA-OAEP]
        AR[AccountsRepository<br/>in-memory]
        TR[TransactionRepository<br/>in-memory]
    end

    UI --> ZS
    UI --> TQ
    TQ --> AC
    AC -.->|POST /demo/send| DL
    AC -.->|POST /bridge/ingest| BL
    AC -.->|GET /info/accounts| IL
    AC -.->|GET /info/transactions| IL
    
    BL --> IS
    IS --> ID
    IS --> CS
    IS --> SS
    SS --> AR
    SS --> TR
    DL --> CS
```

---

## Frontend / Backend Responsibility Boundary

| Domain | Frontend Owns | Backend Owns |
|--------|---------------|--------------|
| **Devices & Topology** | ✅ 8 virtual devices, adjacency list | ❌ |
| **Packet Propagation** | ✅ Fan-out gossip, TTL, visited tracking | ❌ |
| **4G Connectivity** | ✅ Dynamic simulation (randomized intervals) | ❌ |
| **Bridge Eligibility** | ✅ `has4G` flag + manual upload trigger | ❌ |
| **Local Activity Log** | ✅ Gossip events, 4G changes, injections | ❌ |
| **Mesh Reset** | ✅ `resetMesh()` clears ephemeral state | ❌ |
| **Accounts & Balances** | ❌ Read-only via `useAccounts()` | ✅ Source of truth, debit/credit |
| **Transactions** | ❌ Read-only via `useTransactions()` | ✅ Ledger, statuses, bridge metadata |
| **Encryption/Decryption** | ❌ Never sees plaintext | ✅ Hybrid AES-GCM + RSA-OAEP |
| **Idempotency** | ❌ Tracks `uploadedPacketIds` for UI dedup | ✅ SHA-256(ciphertext) atomic claim |
| **Freshness/Replay** | ❌ | ✅ `signedAt` + `nonce` validation |
| **Settlement** | ❌ | ✅ Atomic debit/credit + transaction record |

**Key principle:** The frontend must never be the source of truth for balances or transactions. They are derived exclusively from backend queries.

---

## Complete Payment Lifecycle

```mermaid
sequenceDiagram
    participant User
    participant FE as Frontend
    participant BE as Backend
    
    User->>FE: Compose (sender, receiver, amount, PIN)
    FE->>FE: hashPin(PIN) → SHA-256
    FE->>BE: POST /api/demo/send {senderVpa, receiverVpa, amount, pinHash}
    BE->>BE: PaymentInstruction {sender, receiver, amount, pinHash, nonce, signedAt}
    BE->>BE: encrypt() → MeshPacket {packetId, ttl:5, createdAt, ciphertext}
    BE-->>FE: MeshPacket (opaque ciphertext)
    FE->>FE: injectPacket('alice', packet) → Zustand packets[alice]=[packet]
    FE->>FE: addActivity("Packet injected into alice")
    
    loop Gossip Rounds (user clicks "Run Gossip Round")
        FE->>FE: gossipFullCycle() — fan-out BFS
        FE->>FE: For each packet at each device:<br/>  copy to unvisited neighbors<br/>  TTL--<br/>  track visited per packetId
        FE->>FE: packetCount = packets[deviceId].length
    end
    
    User->>FE: Click "Bridges Upload to Backend"
    FE->>FE: Find 4G devices with unuploaded packets
    FE->>BE: POST /api/bridge/ingest {data: packet}<br/>Headers: x-bridge-node-id, x-hop-count
    BE->>BE: hash = SHA-256(ciphertext)
    BE->>BE: idempotency.claim(hash) → true only for first
    BE->>BE: decrypt() → PaymentInstruction (auth tag verifies)
    BE->>BE: freshnessCheck(signedAt, nonce)
    BE->>BE: settle() → debit sender, credit receiver, save Transaction
    BE-->>FE: {outcome: "SETTLED", packetHash, transactionId}
    FE->>FE: invalidateQueries(['accounts', 'transactions'])
    FE->>FE: UI updates with new balances & transaction row
```

---

## Mesh Architecture

### Topology (8 Devices)

```mermaid
graph LR
    alice[Alice] --> stranger1[Stranger 1]
    alice --> stranger2[Stranger 2]
    alice --> dave[Dave]
    bob[Bob] --> stranger1
    bob --> stranger2
    bob --> stranger3[Stranger 3]
    carol[Carol] --> stranger2
    carol --> stranger4[Stranger 4]
    dave --> alice
    dave --> stranger3
    dave --> stranger4
    stranger1 --> alice
    stranger1 --> bob
    stranger1 --> stranger2
    stranger1 --> stranger3
    stranger2 --> alice
    stranger2 --> bob
    stranger2 --> stranger1
    stranger2 --> stranger3
    stranger2 --> carol
    stranger3 --> bob
    stranger3 --> stranger1
    stranger3 --> stranger2
    stranger3 --> stranger4
    stranger3 --> dave
    stranger4 --> carol
    stranger4 --> dave
    stranger4 --> stranger3
```

### Gossip Semantics: Fan-Out (Not Move)

| Aspect | Behavior |
|--------|----------|
| **Source device** | **Retains** the packet after gossiping |
| **Neighbors** | Receive **copies** of the packet (TTL decremented) |
| **Propagation** | BFS from each device holding a packet |
| **Loop prevention** | Per-packet `visited: string[]` — a device never receives the same `packetId` twice |
| **TTL** | Starts at 5, decrements per hop; packets with `ttl <= 0` don't propagate |
| **Packet count UI** | `packetCount = packets[deviceId].length` — "packets this device has seen/received" |

### Dynamic 4G Simulation

- **Mechanism**: `setInterval` every 3s, each device has 15% chance to toggle `has4G`
- **Duration**: When gaining 4G, auto-disconnect after 5–15s (randomized)
- **Multiple bridges**: Several devices can have 4G simultaneously
- **Bridge upload**: Manual button; uploads all unuploaded packets from all 4G devices in parallel

---

## Security Architecture

### Hybrid Encryption Pipeline

```
PaymentInstruction (JSON)
        │
        ▼
┌─────────────────────────────────────┐
│ AES-256-GCM                         │
│  • Random 32-byte key               │
│  • Random 12-byte IV                │
│  • Auth tag (16 bytes)              │
└─────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────┐
│ RSA-2048-OAEP-SHA256                │
│  • Encrypts the AES key             │
│  • 256-byte output                  │
└─────────────────────────────────────┘
        │
        ▼
Wire Format (concatenated):
[ RSA-encrypted AES key (256B) ][ IV (12B) ][ AES ciphertext (variable) ][ GCM auth tag (16B) ]
        │
        ▼
Base64 → MeshPacket.ciphertext
```

### Why This Design?

| Choice | Rationale |
|--------|-----------|
| **AES-256-GCM** | Fast, authenticated encryption; ciphertext + tag = tamper evidence |
| **RSA-OAEP-SHA256** | Key wrapping only (RSA can't encrypt large payloads); OAEP prevents padding oracle attacks |
| **12-byte IV** | GCM standard; must never repeat with same key |
| **GCM auth tag** | Any bit-flip in ciphertext/IV/tag throws on decrypt — server cannot process tampered data |
| **SHA-256(ciphertext) for idempotency** | Ciphertext is authenticated; two legitimate deliveries of same payment are byte-identical. `packetId` is in outer wrapper and forgeable. |
| **`nonce` + `signedAt` inside encrypted payload** | Attacker cannot modify without breaking GCM tag. `nonce` distinguishes legitimate repeat payments; `signedAt` expires replays after 24h. |

---

## State Management Architecture

### Zustand (`meshStore.ts`) — Ephemeral Mesh State

```typescript
interface MeshState {
  // Persistent (survives refresh via localStorage)
  devices: Device[]           // id, name, type (has4G/packetCount reset on hydration)
  topology: MeshTopology      // adjacency list
  
  // Ephemeral (reset on refresh, resetMesh(), new session)
  packets: Record<string, MeshPacket[]>    // deviceId → packets[]
  packetVisited: Record<string, string[]>  // packetId → visited deviceIds[]
  activity: ActivityEvent[]                // local log
  uploadedPacketIds: string[]              // deduplication for bridge upload
  connectivityIntervalId: number | null    // 4G simulation timer
}
```

**Persistence boundary** (`partialize`):
```typescript
partialize: (state) => ({
  devices: state.devices.map(d => ({ id: d.id, name: d.name, type: d.type })),
  topology: state.topology,
})
```
Only device identity + topology persist. `has4G`, `packetCount`, `packets`, `activity`, `packetVisited`, `uploadedPacketIds` are **always fresh** on hydration.

### TanStack Query — Server State

```typescript
// Query keys
queryKeys = { accounts: ['accounts'], transactions: ['transactions'] }

// Hooks
useAccounts()     → GET /api/info/accounts
useTransactions() → GET /api/info/transactions
useSendDemoPayment() → POST /api/demo/send → injectPacket('alice')
useIngestPacket()   → POST /api/bridge/ingest → invalidate accounts + transactions
```

**Cache config:** `staleTime: 30s`, `gcTime: 5m`, `retry: 1`, no `refetchOnWindowFocus`.

---

## Major Engineering Decisions

| # | Problem | Decision | Why | Trade-off |
|---|---------|----------|-----|-----------|
| 1 | Where does mesh simulation live? | **Frontend** | Real-time interactive UX; true offline-first; backend stays stateless for mesh | Backend can't enforce mesh invariants |
| 2 | Gossip semantics | **Fan-out** (source retains packet) | Matches "packets seen" UI mental model; avoids complex hand-off logic | Packet duplication in state (mitigated by `packetVisited`) |
| 3 | State separation | **Zustand + TanStack Query** | Clear ownership: client physics vs server truth | Two state systems to understand |
| 4 | Idempotency key | **SHA-256(ciphertext)** | Ciphertext is GCM-authenticated; identical deliveries = identical ciphertext | Requires decrypt to get business key (sender/receiver/amount) |
| 5 | Bridge upload | **Manual button** | Demo clarity — user sees "bridge hits 4G" step explicitly | Not automatic; production would be event-driven |
| 6 | 4G simulation | **Dynamic randomized** | Realistic enough for demo; no WebRTC/BLE complexity | Not real connectivity |
| 7 | Ephemeral mesh state | **Not persisted** | Clean slate on refresh; no stale packets confusing UI | User loses in-flight demo progress on reload |
| 8 | Hydration fix | **`suppressHydrationWarning` on `<body>`** | Browser extensions (Bitdefender, Grammarly) inject attributes | Masks real hydration bugs if any exist |

---

## Engineering Challenges & Solutions

| Challenge | Root Cause | Solution |
|-----------|------------|----------|
| **Java → TypeScript migration** | Spring Boot services, JPA, ConcurrentHashMap → Express, in-memory, Map | Ported service logic 1:1; replaced `ConcurrentHashMap.putIfAbsent` with `Map.get/set` + atomic check |
| **AES-GCM implementation** | `decipher.setAuthTag()` must be called **before** `decipher.final()` | Fixed ordering in `Crypto.decrypt()`; added length validation |
| **RSA key loading** | `fs.readFileSync` path resolution differs in ESM | `path.resolve(process.cwd(), 'keys', filename)` |
| **Duplicate bridge ingestion** | Frontend uploaded same packet multiple times | `uploadedPacketIds` in Zustand + backend idempotency on ciphertext hash |
| **Gossip not propagating** | Original code used move semantics + stale `get()` capture + frozen `Set` | Rewrote `gossipFullCycle`: single-pass fan-out, deep-clone `packetVisited`, single `set()` |
| **Zustand selector instability** | Object selectors returning new refs every render | `useShallow` on all array/object selectors (`useDevices`, `usePackets`, etc.) |
| **Hydration mismatch** | Browser extensions inject `bis_skin_checked`, `data-gr-ext-installed`, `__processed_...` on `<body>` | `suppressHydrationWarning` on `<body>` (minimal, targeted) |

---

## Production Gap

| Demo | Production |
|------|------------|
| In-memory `Account[]` + `Transaction[]` | PostgreSQL + Drizzle ORM (or Prisma) |
| `Map<string, Date>` idempotency (24h TTL) | Redis `SET key NX EX 86400` |
| RSA keypair from `keys/*.pem` (regenerated on restart) | Private key in HSM / AWS KMS / HashiCorp Vault |
| `POST /api/demo/send` creates packet server-side | Same logic on Android (Kotlin) / iOS (Swift) |
| Simulated mesh (`meshStore.ts`) | Real BLE GATT / Wi-Fi Direct / Android Nearby |
| No auth on `/bridge/ingest` | mTLS or signed bridge-node certificates |
| No rate limiting | Per-bridge rate limit + per-sender velocity check |
| Console logs | Structured JSON logs → SIEM; alerts on `INVALID` spikes |
| H2 console exposed | Disabled |
| Demo VPAs, fixed PINs | Real KYC'd users, real VPA resolution, hardware-backed PIN |

**The cryptography and idempotency code is essentially production-shaped. The infrastructure around it is what changes.**

---

## Project Structure

```
upi-offline-mesh/
├── frontend/
│   ├── app/
│   │   ├── page.tsx              # Dashboard (orchestrator)
│   │   ├── layout.tsx            # Root layout + ReticleDev
│   │   ├── providers.tsx         # QueryProvider
│   │   ├── reticle-dev.tsx       # Reticle connection (dev only)
│   │   └── globals.css           # Tailwind v4 + CSS variables
│   ├── components/
│   │   ├── mesh/                 # MeshDevices, MeshDeviceCard
│   │   ├── payment/              # DemoFlow, FlowStep, PaymentComposer
│   │   ├── accounts/             # AccountBalances
│   │   ├── transactions/         # TransactionLedger
│   │   ├── activity/             # ActivityLog
│   │   └── ui/                   # shadcn/ui primitives
│   ├── lib/
│   │   ├── store/meshStore.ts    # Zustand — mesh physics
│   │   ├── query/                # TanStack Query setup + hooks
│   │   │   ├── Provider.tsx
│   │   │   ├── queryClient.ts
│   │   │   ├── queryKeys.ts
│   │   │   └── hooks/            # useAccounts, useTransactions, useSendDemoPayment, useIngestPacket
│   │   ├── api/                  # API client layer
│   │   │   ├── client.ts         # fetch wrapper + ApiError
│   │   │   ├── demo.api.ts       # POST /demo/send
│   │   │   ├── bridge.api.ts     # POST /bridge/ingest
│   │   │   ├── accounts.api.ts   # GET /info/accounts
│   │   │   ├── transactions.api.ts # GET /info/transactions
│   │   │   └── types.ts          # MeshPacket, BackendAccount, etc.
│   │   ├── mockData.ts           # initialDevices, initialTopology, initialAccounts
│   │   └── utils/rng.ts          # xoshiro256** for 4G simulation
│   ├── types/                    # TypeScript interfaces
│   │   ├── mesh.ts, payment.ts, account.ts, transaction.ts, activity.ts
│   └── package.json              # pnpm dev / build / lint / tsc
│
├── backend/
│   ├── src/
│   │   ├── app.ts                # Express setup (helmet, cors, slow-down, router)
│   │   ├── router/
│   │   │   ├── main.route.ts     # /health, /server-key, /demo/send, /bridge/ingest, /mesh/*, /info/*
│   │   │   ├── mesh.route.ts     # /mesh/inject, /gossip, /flush (stubs)
│   │   │   └── info.route.ts     # /info/accounts, /info/transactions
│   │   ├── controllers/
│   │   │   ├── demo.controller.ts      # POST /demo/send → DemoService
│   │   │   ├── bridge.controller.ts    # POST /bridge/ingest → IngestService
│   │   │   ├── info.controller.ts      # GET /info/accounts, /info/transactions
│   │   │   ├── mesh.controller.ts      # Stubs
│   │   │   └── serverKey.controller.ts # GET /server-key
│   │   ├── service/
│   │   │   ├── crypto.service.ts       # AES-256-GCM + RSA-OAEP + hashCipherText
│   │   │   ├── demo.service.ts         # createPacket (PaymentInstruction → MeshPacket)
│   │   │   ├── ingest.service.ts       # Pipeline: hash → claim → decrypt → freshness → settle
│   │   │   ├── settlement.service.ts   # debit/credit + Transaction save
│   │   │   ├── accounts.service.ts     # AccountService (repo façade)
│   │   │   ├── idempotency.service.ts  # Map-based claim + evictExpired
│   │   │   └── getServerKey.service.ts # Load public.pem
│   │   ├── repository/
│   │   │   ├── accounts.repository.ts  # In-memory Account[]
│   │   │   └── transaction.repository.ts # In-memory Transaction[] + packetHash unique check
│   │   ├── models/                     # Account, MeshPacket, TransactionRepository interfaces
│   │   └── types/schema.ts             # Zod schemas + inferred types
│   ├── keys/
│   │   ├── private.pem
│   │   └── public.pem
│   └── package.json                    # pnpm dev / build / start / lint / tsc
│
├── README.md                           # This file
└── PHASE_F_QA_REPORT.md                # E2E test results
```

---
 
 ## Running the Project
 
 ### Prerequisites
 - Node.js 20+ (for Next.js 16)
 - pnpm 10+ (`corepack enable && corepack prepare pnpm@latest --activate`)
 
 ### Development (Local)
 
 ```bash
 # Terminal 1 — Backend (port 5000)
 cd backend
 pnpm install
 pnpm dev          # tsx watch src/app.ts
 
 # Terminal 2 — Frontend (port 3000)
 cd frontend
 pnpm install
 pnpm dev          # next dev
 ```
 
 Open **http://localhost:3000** — the dashboard loads, fetches accounts from `http://localhost:5000/api`, and is ready for the demo flow.
 
 ### Production Deployment
 
 #### Environment Variables
 
 **Backend** (`backend/.env`):
 ```bash
 PORT=5000
 NODE_ENV=production
 DATABASE_URL=<your-neon-or-postgres-url>
 CORS_ORIGIN=https://your-frontend-domain.com
 RSA_PRIVATE_KEY_PATH=/secure/path/to/private.pem
 RSA_PUBLIC_KEY_PATH=/secure/path/to/public.pem
 ```
 
 **Frontend** (`frontend/.env`):
 ```bash
 NEXT_PUBLIC_API_BASE_URL=https://your-backend-domain.com/api
 ```
 
 #### Key Management
 - **Never commit production RSA keys to Git**
 - Production private/public keys must be mounted at runtime (e.g., Kubernetes secrets, Docker secrets, AWS Secrets Manager, HashiCorp Vault)
 - The application loads keys from `RSA_PRIVATE_KEY_PATH` and `RSA_PUBLIC_KEY_PATH` environment variables
 - For local development, keys in `backend/keys/` are used (gitignored)
 
 #### Build & Start
 
 ```bash
 # Backend
 cd backend
 pnpm install --frozen-lockfile
 pnpm run build    # tsc → dist/
 pnpm run start    # node dist/app.js
 
 # Frontend
 cd frontend
 pnpm install --frozen-lockfile
 pnpm run build    # next build
 pnpm run start    # next start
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
 - Proxy `api/*` to backend, `/` to frontend
 
 ### Quality Gates
 
 ```bash
 # Frontend
 cd frontend
 pnpm exec tsc --noEmit   # TypeScript
 pnpm run lint            # ESLint
 pnpm run build           # Next.js production build
 
 # Backend
 cd backend
 pnpm exec tsc --noEmit   # TypeScript
 pnpm run lint            # ESLint (source only)
 pnpm run build           # tsc → dist/
 ```
 
 ---

## Testing / Verification

The project uses **Reticle** for browser-driven E2E verification. The verified flow (17 test cases, all passing per `PHASE_F_QA_REPORT.md`):

1. **Initial Dashboard** — 8 devices render, accounts load, no console errors
2. **Normal Payment** — Alice → Bob ₹500: Inject → Gossip (4 hops) → Bridge → Settlement → balances update → transaction appears
3. **Mesh/Gossip** — Packet moves correctly along topology, TTL decrements, activity logged
4. **Duplicate Ingestion** — Frontend `uploadedPacketIds` prevents duplicate bridge upload
5. **Reset Mesh** — Frontend mesh resets (packets=0, activity cleared), backend state preserved
6. **Second Payment** — Uses current backend balances (Alice 4700→4500, Bob 3300→3500)
7. **Insufficient Balance** — ₹999999 rejected, balances unchanged
8. **Invalid Amounts** — ₹0 and negative blocked by frontend validation
9. **Duplicate Clicks** — `useState` inject lock prevents double `/api/demo/send`
10. **Page Refresh** — Backend state correct; Zustand starts clean (only devices+topology persist)
11. **Console Errors** — None critical
12. **API Direct Sanity** — Server state matches UI
13. **Crypto/Security** — PIN hashed client-side, ciphertext opaque, backend decrypts
14. **State Boundary** — Zustand/TanStack Query separation clean

---

## Limitations (Honest)

These are **not implementation bugs** — they're inherent to "no internet anywhere in the chain":

1. **No offline proof of funds** — When sender shows "₹500 sent," it's an IOU. If the account is empty when the packet reaches the backend, settlement is `REJECTED` and the receiver has no recourse. Real UPI Lite solves this with a pre-funded hardware-backed wallet giving cryptographic proof of balance offline.

2. **Offline double-spend is possible** — A sender with ₹500 can inject a packet to Bob in basement A, walk to basement B, inject another to Carol. Whichever reaches the backend first wins; the other is `REJECTED`.

3. **Real Bluetooth is hard** — Background BLE on Android is throttled since Android 8; iOS peripheral mode is restricted. Reliable connections between strangers' phones without active apps is genuinely difficult. This demo simulates the mesh in software.

4. **Privacy / metadata** — A stranger can't read your transaction, but they know they're carrying one. Production would require regulatory disclosure and clarity on device-seizure liability.

**Calling this "mesh-routed deferred settlement" rather than "real-time offline UPI" is the more accurate and defensible pitch.**

---

## License

MIT License.