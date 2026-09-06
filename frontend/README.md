# Frontend — UPI Offline Mesh

> Low-level engineering documentation for the Next.js frontend. Audience: a developer who wants to understand and modify the frontend safely.

**Stack:** Next.js 16.3.4 · React 19.2.8 · TypeScript 5 · Zustand 5.0.15 · TanStack Query 5.102.8 · Tailwind CSS v4 · shadcn/ui (Radix UI primitives)

---

## Frontend Responsibilities

| Owns (Frontend) | Does NOT Own |
|-----------------|--------------|
| Virtual devices (8) | Account balances |
| Mesh topology (adjacency list) | Transaction ledger |
| Packet propagation (fan-out gossip) | Encryption/decryption |
| TTL, visited tracking, loop prevention | Idempotency decisions |
| Dynamic 4G connectivity simulation | Freshness/replay validation |
| Bridge eligibility (`has4G`) + manual upload | Settlement logic |
| Local activity log | PIN hashing (done client-side for demo) |
| Mesh reset (`resetMesh()`) | Backend transaction IDs |

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        Next.js App Router                        │
├─────────────────────────────────────────────────────────────────┤
│  app/page.tsx (Dashboard)                                        │
│   ├── useDevices() ──► Zustand: devices[]                       │
│   ├── useActivity() ──► Zustand: activity[]                     │
│   ├── useMeshActions() ──► injectPacket, gossipFullCycle, ...   │
│   ├── useAccounts() ──► TanStack Query: GET /info/accounts      │
│   ├── useTransactions() ──► TanStack Query: GET /info/transactions│
│   ├── useSendDemoPayment() ──► POST /demo/send → injectPacket   │
│   └── useIngestPacket() ──► POST /bridge/ingest → invalidate    │
├─────────────────────────────────────────────────────────────────┤
│  lib/store/meshStore.ts          — Mesh physics (Zustand)       │
│  lib/query/                      — Server state (TanStack Query) │
│  lib/api/                        — API client layer             │
│  lib/mockData.ts                 — Initial devices, topology    │
│  lib/utils/rng.ts                — xoshiro256** for 4G          │
└─────────────────────────────────────────────────────────────────┘
```

---

## Folder Structure

```
frontend/
├── app/
│   ├── page.tsx              # Dashboard — orchestrates entire flow
│   ├── layout.tsx            # Root layout + ReticleDev (dev only)
│   ├── providers.tsx         # QueryProvider wrapper
│   ├── reticle-dev.tsx       # Reticle connection (post-hydration)
│   └── globals.css           # Tailwind v4 + CSS variables
├── components/
│   ├── mesh/
│   │   ├── MeshDevices.tsx   # List of device cards + 4G summary badge
│   │   └── MeshDeviceCard.tsx # Single device: type, name, 4G badge, packetCount
│   ├── payment/
│   │   ├── DemoFlow.tsx      # 4-step wizard (Compose → Gossip → Bridge → Settled)
│   │   ├── FlowStep.tsx      # Step UI with status indicator
│   │   └── PaymentComposer.tsx # Sender/Receiver/Amount/PIN form
│   ├── accounts/
│   │   └── AccountBalances.tsx # Table: VPA, Holder, Balance (green)
│   ├── transactions/
│   │   └── TransactionLedger.tsx # Table: ID, From, To, Amount, Status, Bridge, Hops, Settled
│   ├── activity/
│   │   └── ActivityLog.tsx   # Scrollable log with timestamps
│   └── ui/                   # shadcn/ui primitives (Button, Card, Badge, Input, Select, Table)
├── lib/
│   ├── store/
│   │   └── meshStore.ts      # Zustand store — mesh physics (365 lines)
│   ├── query/
│   │   ├── Provider.tsx      # QueryClientProvider
│   │   ├── queryClient.ts    # createQueryClient (staleTime: 30s, gcTime: 5m)
│   │   ├── queryKeys.ts      # ['accounts'], ['transactions']
│   │   └── hooks/
│   │       ├── useAccounts.ts
│   │       ├── useTransactions.ts
│   │       ├── useSendDemoPayment.ts
│   │       └── useIngestPacket.ts
│   ├── api/
│   │   ├── client.ts         # fetch wrapper + ApiError class
│   │   ├── demo.api.ts       # POST /demo/send → MeshPacket
│   │   ├── bridge.api.ts     # POST /bridge/ingest + headers
│   │   ├── accounts.api.ts   # GET /info/accounts
│   │   ├── transactions.api.ts # GET /info/transactions
│   │   └── types.ts          # MeshPacket, BackendAccount, BackendTransaction, etc.
│   ├── mockData.ts           # initialDevices, initialTopology, initialAccounts
│   └── utils/rng.ts          # xoshiro256** RNG for 4G simulation
├── types/
│   ├── mesh.ts               # Device, MeshTopology, FourGStatus
│   ├── payment.ts            # PaymentForm, SENDER_OPTIONS, RECEIVER_OPTIONS
│   ├── account.ts            # Account, AccountBalancesProps
│   ├── transaction.ts        # Transaction, TransactionStatus, TransactionLedgerProps
│   └── activity.ts           # ActivityEvent, ActivityLogProps
└── package.json
```

---

## State Architecture

### Zustand Store (`lib/store/meshStore.ts`)

**State Shape:**

```typescript
interface MeshState {
  // Persistent (localStorage via persist middleware, version 2)
  devices: Device[];                    // id, name, type — has4G/packetCount reset on hydration
  topology: MeshTopology;               // adjacency list from mockData.ts
  
  // Ephemeral (never persisted, reset on refresh/resetMesh)
  packets: Record<string, MeshPacket[]>;       // deviceId → packets[]
  packetVisited: Record<string, string[]>;     // packetId → visitedDeviceIds[]
  activity: ActivityEvent[];                   // local log
  uploadedPacketIds: string[];                 // deduplication for bridge upload
  connectivityIntervalId: number | null;       // 4G simulation timer
}
```

**Device Type:**
```typescript
interface Device {
  id: string;
  name: string;
  has4G: boolean;        // runtime only
  packetCount: number;   // derived: packets[deviceId].length
  type: 'user' | 'stranger';
}
```

**Key Actions (18 total):**

| Action | Purpose |
|--------|---------|
| `injectPacket(deviceId, packet)` | Add packet to device, update packetCount, init packetVisited, log activity |
| `movePacket(packetId, from, to)` | Move single packet (legacy, used by tests) |
| `gossipFullCycle()` | **Fan-out BFS** — compute all propagations, single `set()` |
| `resetMesh()` | Stop 4G sim, reset all ephemeral state, restart 4G sim |
| `startConnectivitySimulator()` | 3s interval, 15% toggle chance, 5-15s auto-disconnect |
| `setDevice4G(deviceId, has4G)` | Direct 4G toggle (used by simulator) |
| `get4GStatus()` | `{ count, deviceNames[], hasAny }` |

**Persistence (`partialize`):**

```typescript
partialize: (state) => ({
  devices: state.devices.map(d => ({ id: d.id, name: d.name, type: d.type })),
  topology: state.topology,
})
```

**Only** device identity + topology persist. On hydration:
- `has4G` → `false`
- `packetCount` → `0`
- `packets` → `{}`
- `packetVisited` → `{}`
- `activity` → `[]`
- `uploadedPacketIds` → `[]`

**Migration (v0/v1 → v2):** Merges persisted devices with current `initialDevices`, always resets runtime fields.

**Selectors (all use `useShallow`):**

```typescript
export const useDevices = () => useMeshStore(useShallow(s => s.devices));
export const usePackets = () => useMeshStore(useShallow(s => s.packets));
export const useActivity = () => useMeshStore(useShallow(s => s.activity));
export const useUploadedPacketIds = () => useMeshStore(useShallow(s => s.uploadedPacketIds));
export const useMeshActions = () => useMeshStore(useShallow(s => ({ /* 14 actions */ })));
```

---

### TanStack Query Architecture

**Query Keys:**
```typescript
queryKeys = {
  accounts: ['accounts'] as const,
  transactions: ['transactions'] as const,
}
```

**Cache Config (`queryClient.ts`):**
```typescript
defaultOptions: {
  queries: { staleTime: 30_000, gcTime: 5 * 60_000, retry: 1, refetchOnWindowFocus: false },
  mutations: { retry: 0 }
}
```

**Hooks:**

| Hook | Query/Mutation | Invalidation |
|------|----------------|--------------|
| `useAccounts()` | GET `/info/accounts` | — |
| `useTransactions()` | GET `/info/transactions` | — |
| `useSendDemoPayment()` | POST `/demo/send` → `injectPacket('alice')` | — |
| `useIngestPacket()` | POST `/bridge/ingest` | `accounts`, `transactions` |

**Flow:**
```
useSendDemoPayment.onSuccess:
  1. injectPacket('alice', packet)  // Zustand
  2. addActivity("Packet injected into alice")
  3. setStage('gossip')

useIngestPacket.onSuccess:
  1. addActivity("Bridge uploaded packet")
  2. queryClient.invalidateQueries({ queryKey: queryKeys.accounts })
  3. queryClient.invalidateQueries({ queryKey: queryKeys.transactions })
```

**Why TanStack Query is NOT responsible for mesh:**
- Mesh state is **ephemeral, high-frequency, client-only** (gossip runs every click, 4G toggles every 3s)
- TanStack Query excels at **server state**: caching, deduplication, invalidation, retries
- Mixing them would cause: stale mesh reads, unnecessary re-renders, broken persistence boundary

---

## API Client Architecture

**Layer Stack:**
```
Components
    │
    ▼
Hooks (useSendDemoPayment, useIngestPacket, useAccounts, useTransactions)
    │
    ▼
API Functions (demo.api.ts, bridge.api.ts, accounts.api.ts, transactions.api.ts)
    │
    ▼
client.ts (apiClient: get/post/put/delete + ApiError)
    │
    ▼
Backend (NEXT_PUBLIC_API_BASE_URL)
```

**`client.ts` — Shared HTTP Client:**
```typescript
async function request<T>(path, options): Promise<T>
  - Base URL from NEXT_PUBLIC_API_BASE_URL (default: "")
  - JSON content-type
  - Throws ApiError { message, status, data } on non-2xx
  - Handles 204 No Content
```

**Endpoints:**

| File | Function | Method | Path | Request | Response |
|------|----------|--------|------|---------|----------|
| `demo.api.ts` | `sendDemoPayment` | POST | `/demo/send` | `DemoPaymentRequest` | `MeshPacket` |
| `bridge.api.ts` | `ingestPacket` | POST | `/bridge/ingest` | `{ data: MeshPacket }` + headers `x-bridge-node-id`, `x-hop-count` | `{ success, message, data: BridgeIngestResponse }` |
| `accounts.api.ts` | `getAccounts` | GET | `/info/accounts` | — | `BackendAccount[]` |
| `transactions.api.ts` | `getTransactions` | GET | `/info/transactions` | — | `BackendTransaction[]` |

**Environment:**
```bash
# .env.example
NEXT_PUBLIC_API_BASE_URL=http://localhost:5000/api
```

---

## Mesh Simulation

### Fan-Out Gossip Algorithm (`gossipFullCycle`)

```mermaid
flowchart TD
    A[Get current packets, topology, packetVisited] --> B{For each device with packets}
    B --> C{For each packet (reverse order)}
    C --> D[TTL > 0?]
    D -- No --> C
    D -- Yes --> E[visited = packetVisited[packetId] ??= [deviceId]]
    E --> F[Queue: [[deviceId, ttl]]]
    F --> G{While queue not empty}
    G --> H[Shift [current, ttl]]
    H --> I[TTL > 0?]
    I -- No --> G
    I -- Yes --> J[neighbors = topology[current]]
    J --> K{For each neighbor}
    K --> L[visited.includes(neighbor)?]
    L -- Yes --> K
    L -- No --> M[visited.push(neighbor)]
    M --> N[Create forwardedPacket {ttl: ttl-1}]
    N --> O[allUpdates.push({deviceId: neighbor, packet})]
    O --> P[queue.push([neighbor, ttl-1])]
    P --> K
    K --> G
    G --> Q{allUpdates.length > 0?}
    Q -- Yes --> R[Single set(): push packets, update packetCount, packetVisited, activity]
    Q -- No --> S[Return false]
    R --> T[Return true]
```

**Key Properties:**
- **Source retains packet** — `packets[deviceId]` unchanged; copies added to neighbors
- **Packet count** = `packets[deviceId].length` (derived, not independent)
- **Visited tracking** — `Record<string, string[]>` (serializable, not `Set`)
- **TTL decrement** — Per hop, stops at 0
- **Single state update** — All propagations computed in memory, applied in one Immer `set()`

**Topology (from `mockData.ts`):**
```typescript
initialTopology = {
  alice:     ['stranger1', 'stranger2', 'dave'],
  bob:       ['stranger1', 'stranger2', 'stranger3'],
  carol:     ['stranger2', 'stranger4'],
  dave:      ['alice', 'stranger3', 'stranger4'],
  stranger1: ['alice', 'bob', 'stranger2', 'stranger3'],
  stranger2: ['alice', 'bob', 'stranger1', 'stranger3', 'carol'],
  stranger3: ['bob', 'stranger1', 'stranger2', 'stranger4', 'dave'],
  stranger4: ['carol', 'dave', 'stranger3'],
}
```

---

## Dynamic 4G Simulation

**Implementation (`startConnectivitySimulator`):**
- **Interval**: 3 seconds
- **Per-device probability**: 15% chance to toggle `has4G`
- **On connect**: Schedule auto-disconnect after 5–15 seconds (randomized via `rng.nextRange`)
- **Multiple bridges**: Several devices can have `has4G: true` simultaneously
- **Activity logging**: Each toggle logs `"${device.name} 4G connected/disconnected"`

**RNG (`lib/utils/rng.ts`):**
- **Algorithm**: xoshiro256** (fast, good quality, seedable)
- **Instance**: `export const rng = new RNG()` (seeded from `crypto.getRandomValues`)
- **Methods**: `nextFloat()`, `nextInt(max)`, `nextRange(min, max)`, `shuffle(array)`

**Bridge Eligibility:**
```typescript
// In handleBridgeUpload (page.tsx)
for (const device of devices) {
  if (!device.has4G) continue;
  const devicePackets = getPackets(device.id);
  for (const packet of devicePackets) {
    if (!uploadedPacketIds.includes(packet.packetId)) {
      packetsToUpload.push({ packet, bridgeDeviceId: device.id });
    }
  }
}
```

---

## Component Architecture

| Component | Responsibility | State Consumed | Actions Triggered |
|-----------|----------------|----------------|-------------------|
| `Dashboard` (`page.tsx`) | Orchestrator — composes all pieces | `devices`, `activity`, `accounts`, `transactions` | `handleInject`, `handleGossipRound`, `handleBridgeUpload`, `handleReset` |
| `DemoFlow` | 4-step wizard UI | `form`, `stage`, `disabled`, `isGossipRunning`, `isBridgeUploading` | `onInject`, `onGossipRound`, `onBridgeUpload`, `onReset` |
| `PaymentComposer` | Sender/Receiver/Amount/PIN form | `form` (controlled) | `onChange`, `onSubmit` |
| `FlowStep` | Step indicator + button/explanation | `step`, `title`, `status`, `buttonDisabled` | `onButtonClick` |
| `MeshDevices` | List wrapper + 4G summary badge | `devices` (Device[]) | — |
| `MeshDeviceCard` | Single device row | `device` (Device) | — |
| `AccountBalances` | Table: VPA, Holder, Balance | `accounts` (Account[]), `isLoading`, `error` | — |
| `TransactionLedger` | Table: ID, From, To, Amount, Status, Bridge, Hops, Settled | `transactions` (Transaction[]), `isLoading`, `error` | — |
| `ActivityLog` | Scrollable timestamped log | `events` (ActivityEvent[]) | — |

**Data Flow:**
```
Dashboard
├── useDevices() ──────► MeshDevices ──► MeshDeviceCard[]
├── useActivity() ────► ActivityLog
├── useAccounts() ────► AccountBalances
├── useTransactions() ─► TransactionLedger
├── useSendDemoPayment() ──► POST /demo/send ──► injectPacket('alice')
├── useIngestPacket() ────► POST /bridge/ingest ──► invalidate queries
└── useMeshActions() ────► gossipFullCycle, resetMesh, get4GStatus, etc.
```

---

## End-to-End Payment Flow

```mermaid
sequenceDiagram
    participant User
    participant Dashboard
    participant ZS as Zustand
    participant API
    participant BE as Backend
    participant TQ as TanStack Query
    
    User->>Dashboard: Fill form (Alice → Bob, ₹500, PIN)
    Dashboard->>Dashboard: hashPin(PIN) via crypto.subtle.digest('SHA-256')
    Dashboard->>API: sendDemoPayment({senderVpa, receiverVpa, amount, pinHash})
    API->>BE: POST /api/demo/send
    BE->>BE: PaymentInstruction + encrypt() → MeshPacket
    BE-->>API: MeshPacket {packetId, ttl:5, ciphertext}
    API-->>Dashboard: MeshPacket
    Dashboard->>ZS: injectPacket('alice', packet)
    ZS->>ZS: packets.alice = [packet]; packetCount=1; packetVisited[packetId]=['alice']
    Dashboard->>Dashboard: setStage('gossip')
    
    User->>Dashboard: Click "Run Gossip Round"
    Dashboard->>ZS: gossipFullCycle()
    ZS->>ZS: Fan-out BFS → copies to stranger1, stranger2, dave (TTL 4)
    ZS->>ZS: packetCount updated on all reached devices
    
    User->>Dashboard: Click "Bridges Upload to Backend"
    Dashboard->>ZS: get4GStatus() → {hasAny: true, deviceNames: ['stranger2']}
    Dashboard->>ZS: getPackets('stranger2') → [packet]
    Dashboard->>API: ingestPacket(packet, 'stranger2', hopCount)
    API->>BE: POST /api/bridge/ingest + headers
    BE->>BE: SHA-256(ciphertext) → claim → decrypt → freshness → settle
    BE-->>API: {outcome: "SETTLED", packetHash, transactionId}
    API-->>Dashboard: Success
    Dashboard->>TQ: invalidateQueries(['accounts', 'transactions'])
    TQ->>BE: GET /info/accounts, GET /info/transactions
    TQ-->>Dashboard: Updated balances + new transaction row
```

---

## Persistence & Reset

### What Persists (localStorage `upi-mesh-storage` v2)
```json
{
  "devices": [
    {"id": "alice", "name": "Alice", "type": "user"},
    {"id": "bob", "name": "Bob", "type": "user"},
    ...
  ],
  "topology": { "alice": ["stranger1", ...], ... }
}
```

### What Does NOT Persist (Ephemeral)
| State | Reset On |
|-------|----------|
| `packets` | Refresh, `resetMesh()` |
| `packetVisited` | Refresh, `resetMesh()` |
| `activity` | Refresh, `resetMesh()` |
| `uploadedPacketIds` | Refresh, `resetMesh()` |
| `has4G` | Refresh, `resetMesh()`, 4G simulator |
| `packetCount` | Derived from `packets` |

### `resetMesh()` Behavior
```typescript
resetMesh: () => {
  stopConnectivitySimulator();
  set(state => {
    state.devices = initialDevices.map(d => ({ ...d, packetCount: 0, has4G: false }));
    state.topology = initialTopology;
    state.packets = {};
    state.packetVisited = {};
    state.activity = [];
    state.uploadedPacketIds = [];
    state.activity.push({ message: 'Mesh and cache reset' });
  });
  startConnectivitySimulator();
}
```
**Backend state is NEVER reset** — only frontend mesh clears.

---

## Hydration / Rendering Considerations

### `suppressHydrationWarning` on `<body>`
```tsx
// app/layout.tsx
<body className="min-h-full flex flex-col" suppressHydrationWarning>
```
**Reason:** Browser extensions (Bitdefender `bis_skin_checked`, Grammarly `data-gr-ext-installed`, Chrome `__processed_...`) inject attributes on `<body>` during hydration. This is a **minimal, targeted fix** — not a blanket suppression.

### ReticleDev (Dev Only)
```tsx
// app/reticle-dev.tsx
useEffect(() => {
  if (process.env.NODE_ENV !== 'development') return;
  import('@reticlehq/react').then(({ reticle, install, registerStore, registerCapabilities }) => {
    install();
    reticle.connect({ projectId: 'frontend-74beda43', ... });
    registerStore('mesh', useMeshStore);  // Enables reticle_state for mesh
    registerCapabilities({ stores: ['mesh'] });
  });
}, []);
```
- Runs **after hydration** (client-only)
- Registers Zustand store for Reticle inspection
- Does not affect production builds

### SSR-Safe Patterns
- No `Date.now()`, `Math.random()`, `crypto.randomUUID()` during render
- All dynamic state initialized in `useEffect` or Zustand actions
- `useShallow` on all object/array selectors prevents referential instability

---

## UI / Styling Stack

| Tool | Role | Scope |
|------|------|-------|
| **Tailwind CSS v4** | Utility-first CSS, CSS variables for theming | Presentation only — colors, spacing, layout, dark mode |
| **shadcn/ui** | Radix UI primitives + Tailwind styling | Accessible components (Dialog, Select, Button, Card, Badge, Table, Input) |
| **@phosphor-icons/react** | Icon set | Visual indicators (Globe, refresh, upload, trash) |

**Important:** Neither Tailwind nor shadcn/ui owns any mesh, payment, or backend state. They are pure presentation-layer concerns.

---

## Engineering Challenges & Fixes

| Challenge | Root Cause | Fix |
|-----------|------------|-----|
| **Hydration mismatch** | Browser extensions inject attributes on `<body>` | `suppressHydrationWarning` on `<body>` only |
| **Zustand `getServerSnapshot` warning / selector instability** | Object selectors returned new refs every render | `useShallow` on `useDevices`, `usePackets`, `useActivity`, `useUploadedPacketIds` |
| **Duplicate injection on rapid clicks** | `useRef` lock released in `finally` before re-render | `useState` inject lock — triggers re-render, disables button immediately |
| **Stale packets after refresh** | `persist` middleware included `packets`, `activity`, `uploadedPacketIds` | `partialize` now only persists `devices` (id/name/type) + `topology` |
| **Gossip not propagating** | Move semantics + stale `get()` capture + frozen `Set` in `packetVisited` | Rewrote `gossipFullCycle`: fan-out, deep-clone `packetVisited`, single `set()` |
| **`packetVisited` serialization** | `Set` not serializable, frozen by Immer | Changed to `Record<string, string[]>`, deep-clone on each gossip cycle |

---

## Frontend QA Checklist

Verified flow (per `PHASE_F_QA_REPORT.md`):

| Test | Criteria |
|------|----------|
| **Compose → Inject → Gossip → Bridge → Settlement → Refetch** | All 17 test cases pass |
| **Duplicate clicks** | Exactly 1 POST `/demo/send` per compose |
| **Page refresh** | Clean mesh (packets=0), backend balances preserved |
| **Reset Mesh** | Ephemeral state cleared, devices+topology persist, 4G restarts |
| **Insufficient balance** | ₹999999 rejected, no balance change |
| **Invalid amounts** | ₹0 and negative blocked by frontend |
| **Duplicate bridge ingestion** | `uploadedPacketIds` prevents re-upload |
| **Console errors** | None critical |

---

## Running the Frontend

### Development (Local)

```bash
cd frontend
pnpm install          # Installs dependencies
pnpm dev              # Next.js dev server (port 3000)
pnpm build            # Production build (Next.js + tsc)
pnpm run lint         # ESLint
pnpm exec tsc --noEmit # TypeScript type check
```

**Environment:**
```bash
# .env (or .env.local)
NEXT_PUBLIC_API_BASE_URL=http://localhost:5000/api
```

### Production Deployment

#### Environment Variables

**Required:**
```bash
# .env.production
NEXT_PUBLIC_API_BASE_URL=https://your-backend-domain.com/api
```

**Note:** `NEXT_PUBLIC_` prefix means this value is embedded in the client bundle. Do not put secrets here.

#### Build & Start

```bash
cd frontend
pnpm install --frozen-lockfile
pnpm run build        # Next.js production build (includes tsc type check)
pnpm run start        # Next.js production server (port 3000 by default)
```

#### Reverse Proxy

- Terminate TLS at Nginx/Traefik/Cloudflare
- Proxy `/` to Next.js production server
- Proxy `/api` to backend (or configure Next.js rewrites for `/api`)

#### Reticle (Dev Verification)

```bash
# Requires Reticle daemon running
npx @reticlehq/server
# Then open http://localhost:3000 — ReticleDev auto-connects
```

**Note:** Reticle is automatically excluded from production builds via `next.config.ts` conditional.

---

## Key Files Quick Reference

| File | Purpose |
|------|---------|
| `app/page.tsx` | Dashboard — 221 lines, orchestrates entire flow |
| `lib/store/meshStore.ts` | Mesh physics — 365 lines, Zustand + persist + immer |
| `lib/query/hooks/useSendDemoPayment.ts` | Injection bridge — API → Zustand |
| `lib/query/hooks/useIngestPacket.ts` | Bridge upload — API → query invalidation |
| `lib/mockData.ts` | Initial devices (8), topology, accounts |
| `lib/utils/rng.ts` | xoshiro256** for deterministic 4G randomness |
| `components/mesh/MeshDeviceCard.tsx` | Device row UI |
| `components/payment/DemoFlow.tsx` | 4-step wizard |
| `components/transactions/TransactionLedger.tsx` | Transaction table with status badges |