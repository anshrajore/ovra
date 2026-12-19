# Third-Party Design References & License Compliance

OVRA strictly adheres to license boundaries:
- **n8n (Sustainable Use License / Enterprise `.ee`):** Zero source code copied, pasted, ported, or paraphrased. Studied solely via public documentation (`docs.n8n.io`) and public behavior.

## Permissively Licensed References (Design Patterns Only)

| Project | Repository | License | Scope Studied | Reused Code? |
|---|---|---|---|---|
| **Activepieces (Core & Community Pieces)** | `activepieces/activepieces` (excluding `packages/ee/` and `server/api/src/app/ee/`) | **MIT** | Type-safe `Piece` / `Property` / `Action` / `Trigger` SDK ergonomics, BullMQ worker separation, and `isolated-vm` / namespace sandboxing concepts | No code copied; clean-room TypeScript implementation in OVRA |
| **Node-RED** | `node-red/node-red` | **Apache-2.0** | Event-driven message passing (`msg.payload`, `msg._msgid`), multi-port flow-control semantics (`Switch`, `Split`/`Join`, `Delay`), and non-blocking node lifecycle | No code copied; clean-room TypeScript implementation in OVRA |
